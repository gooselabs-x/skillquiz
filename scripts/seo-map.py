"""Read built HTML, excluding the header, footer, sidebars and repeated links."""
import csv
from collections import deque
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree

build = Path('.next/server/app')
output = Path('docs/seo')


class Content(HTMLParser):
    def __init__(self):
        super().__init__()
        self.main = False
        self.asides = 0
        self.links = set()

    def handle_starttag(self, tag, attrs):
        if tag == 'main':
            self.main = True
        if tag == 'aside':
            self.asides += 1
        if self.main and not self.asides and tag == 'a':
            href = dict(attrs).get('href') or ''
            url = urlsplit(href)
            if url.path.startswith('/') and not url.netloc:
                self.links.add(url.path)

    def handle_endtag(self, tag):
        if tag == 'main':
            self.main = False
        if tag == 'aside':
            self.asides -= 1


def write(name, header, rows):
    with (output / name).open('w', encoding='utf-8-sig', newline='') as f:
        writer = csv.writer(f, delimiter=';', lineterminator='\n')
        writer.writerow(header)
        writer.writerows(rows)


xml = ElementTree.parse(build / 'sitemap.xml.body')
paths = [urlsplit(node.text).path for node in xml.findall('./{*}url/{*}loc')]
graph = {}
for path in paths:
    document = Content()
    document.feed((build / ((path.strip('/') or 'index') + '.html')).read_text())
    unknown = {p for p in document.links if p.startswith(('/tests/', '/blog/')) and p not in paths}
    if unknown:
        raise SystemExit(f'{path} → {sorted(unknown)}')
    graph[path] = document.links.intersection(paths) - {path}

depth = {'/': 0}
queue = deque(['/'])
while queue:
    page = queue.popleft()
    for dest in graph[page]:
        if dest not in depth:
            depth[dest] = depth[page] + 1
            queue.append(dest)

output.mkdir(parents=True, exist_ok=True)
edges = [(src, dst, 'да' if src in graph[dst] else 'нет')
         for src in paths for dst in sorted(graph[src])]
write('links.csv', ['Откуда', 'Куда', 'Есть обратная ссылка'], edges)
write('pages.csv', ['Страница', 'Кликов от главной в main', 'Входящих', 'Исходящих', 'Входящих из тестов', 'Входящих из статей'],
      ([p, depth.get(p, ''), len(sources), len(graph[p]),
        sum(s.startswith('/tests/') and s.count('/') == 2 for s in sources),
        sum(s.startswith('/blog/') for s in sources)]
       for p in paths for sources in [[s for s in paths if p in graph[s]]]))
print(f'{len(paths)} страниц, {len(edges)} уникальных направленных связей')
for path in paths:
    if path.startswith(('/tests/', '/blog/')) and path not in depth:
        raise SystemExit(f'Нет пути из основного содержимого главной до {path}')
