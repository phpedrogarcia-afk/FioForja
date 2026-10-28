"""Reproduce the original ECO-01 failure against the unchanged M04A Git tree."""
from pathlib import Path
import io
import subprocess
import tarfile
import tempfile

BASE = '0f41576716723432d3754edc08bfe068eceabe35'
ROOT = Path(__file__).resolve().parents[2]
archive_bytes = subprocess.check_output(['git', 'archive', BASE, 'src/game'], cwd=ROOT)
head = (ROOT / 'src/game/broken-reward-eco01.test.ts').read_text(encoding='utf-8').split('type Offer')[0]
case = """test('RED: real broken blade reward should be redeemable',()=>{
 storage();const p=brokenForge();const done=executeFinishSwordTransaction(p.save,p.sim,p.design);
 assert.equal(done.success,true,done.error);
 const claim=executeClaimRewardsTransaction(done.save,done.payload!.pendingRewards!,done.payload);
 assert.equal(claim.success,true,`expected reward; actual=${claim.code}`);
});
"""
with tempfile.TemporaryDirectory(prefix='fioforja-eco01-red-') as tmp:
    target = Path(tmp).resolve()
    assert target.parent == Path(tempfile.gettempdir()).resolve()
    with tarfile.open(fileobj=io.BytesIO(archive_bytes)) as archive:
        archive.extractall(target, filter='data')
    test = target / 'src/game/eco01-baseline-red.test.ts'
    test.write_text(head + case, encoding='utf-8')
    result = subprocess.run(['node', '--experimental-strip-types', '--test', str(test)], capture_output=True, text=True, encoding='utf-8')
    log = 'BASE=' + BASE + '\n' + result.stdout + result.stderr
    (ROOT / 'experiments/ECO-01/evidence/red-baseline.txt').write_text('\n'.join(line.rstrip() for line in log.splitlines()) + '\n', encoding='utf-8')
    if result.returncode == 0 or 'REWARD_SWORD_NOT_FOUND' not in log:
        raise RuntimeError('Expected RED was not observed:\n' + log)
    print('Expected RED confirmed: REWARD_SWORD_NOT_FOUND against ' + BASE)
