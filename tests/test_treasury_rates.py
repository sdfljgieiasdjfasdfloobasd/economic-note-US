import sys, unittest, tempfile, json
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'cloud'))
import treasury_rates as t
HEADER='observation_date,DGS1,DGS2,DGS5,DGS7,DGS10,DGS30\n'
SAMPLE=(HEADER+'2026-12-02,4.70,4.80,4.90,5.00,5.10,5.40\n2026-12-03,4.71,4.86,4.92,4.99,5.08,5.42\n2026-12-04,4.71,.,4.92,4.99,5.08,.\n').encode()
class TreasuryTest(unittest.TestCase):
 def test_values_and_missing(self):
  data={s['id']:s for s in t.parse(SAMPLE)}
  expected={'ust:spread:1-2':15,'ust:spread:2-5':6,'ust:spread:5-10':16,'ust:spread:10-30':34,'ust:spread:2-10':22,'ust:spread:5-30':50,'ust:fly:2-5-10':-10,'ust:fly:5-10-30':-18}
  for sid,v in expected.items():self.assertEqual(data[sid]['observations'][1]['value'],v)
  self.assertIsNone(data['ust:fly:2-5-10']['observations'][2]['value'])
  self.assertIsNone(data['ust:spread:10-30']['observations'][2]['value'])
  self.assertEqual(data['ust:spread:5-10']['observations'][2]['value'],16)
 def test_invalid(self):
  for bad in [SAMPLE.replace(b'DGS30',b'wrong'),SAMPLE.replace(b'4.71',b'bad'),SAMPLE+SAMPLE.splitlines(keepends=True)[1]]:
   with self.assertRaises(ValueError):t.parse(bad)
 def test_update_single_request(self):
  with tempfile.TemporaryDirectory() as tmp, patch.object(t.e,'SERIES',Path(tmp)),patch.object(t.e,'get',return_value=SAMPLE) as get,patch.object(t.e,'save',side_effect=lambda s:s) as save:
   result=t.update();self.assertEqual(len(result),14);get.assert_called_once_with(t.URL);self.assertEqual(save.call_count,14)
 def test_truncated_preserves_all(self):
  with tempfile.TemporaryDirectory() as tmp:
   p=Path(tmp);(p/t.e.key('ust:yield:1')).write_text(json.dumps({'observations':[{'date':'1962-01-02','value':3}]}))
   with patch.object(t.e,'SERIES',p),patch.object(t.e,'get',return_value=SAMPLE),patch.object(t.e,'save') as save,patch.object(t.e,'failure',return_value={'status':'fetch_failed'}):
    result=t.update();save.assert_not_called();self.assertEqual(len(result),14)
if __name__=='__main__':unittest.main()
