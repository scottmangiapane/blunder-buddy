"""Downloads three of the four photo sets into dl/. Fenit has to be downloaded in a browser."""
import json
import os
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

HUB = 'https://huggingface.co/datasets'
SAMRYAN = 'samryan18/chess-dataset'
jobs = [(f'{HUB}/dopaul/chess-pieces-merged/resolve/main/data/{s}-00000-of-00001.parquet', f'dl/data/{s}-00000-of-00001.parquet') for s in ('train', 'valid', 'test')]
jobs += [(f'{HUB}/felixfabricius/robot-chess-commentator-squares/resolve/main/data/boards/{s}-00000-of-00001.parquet', f'dl/felix/{s}.parquet') for s in ('train', 'val', 'test')]
jobs.append((f'{HUB}/felixfabricius/robot-chess-commentator-squares/resolve/main/calibration.json', 'dl/felix/calibration.json'))
tree = json.load(urllib.request.urlopen(f'https://api.github.com/repos/{SAMRYAN}/git/trees/master?recursive=1'))['tree']
for path in (x['path'] for x in tree if x['path'].startswith('labeled_originals/') and x['type'] == 'blob'):
    jobs.append((f'https://raw.githubusercontent.com/{SAMRYAN}/master/{urllib.parse.quote(path)}', f'dl/sam/{os.path.basename(path)}'))


def get(job):
    url, path = job
    if not os.path.exists(path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        urllib.request.urlretrieve(url, path + '.part')
        os.replace(path + '.part', path)


with ThreadPoolExecutor(6) as pool:
    list(pool.map(get, jobs))
print(len(jobs), 'files')
