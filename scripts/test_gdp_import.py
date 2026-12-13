"""Exercise curation and failure recovery without touching the live catalog."""
import json
import tempfile
from pathlib import Path
from unittest.mock import patch
from import_gdp import ROOT, compile_hang, encode

with tempfile.TemporaryDirectory() as tmp:
    out = Path(tmp)
    selection = out/'selection.json'
    config = json.loads((ROOT/'curation/gdp.json').read_bytes())
    mounts = config['mounts']
    for key in mounts:
        mounts[key] = None
    mounts['gdp-7'] = 'gdp-yoy-growth'
    selection.write_bytes(encode(config))
    compile_hang(selection, out)
    mounts['gdp-2'], mounts['gdp-7'] = mounts['gdp-7'], None
    selection.write_bytes(encode(config))
    compile_hang(selection, out)
    good = (out/'gdp.json').read_bytes()
    result = json.loads(good)['mounts']
    assert result['gdp-2']['chartId'] == 'gdp-yoy-growth' and result['gdp-7'] is None
    for bad in ('gdp-yoy-growth', 'gdp-no-such-chart', 'gdp-contributions'):
        mounts['gdp-7'] = bad
        selection.write_bytes(encode(config))
        with patch('import_gdp.render', side_effect=RuntimeError('simulated export failure')):
            try:
                compile_hang(selection, out)
            except (ValueError, RuntimeError) as e:
                print(e)
            else:
                raise AssertionError('Expected failure')
        assert good == (out/'gdp.json').read_bytes()
    print('Changed selection, vacancies and rollback passed')
