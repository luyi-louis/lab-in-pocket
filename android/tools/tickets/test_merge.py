"""Ticket exchange contract: immutable history, image archives and atomic import.
These synthetic records are tests, never packaged or merged into the real history.
Runtime evidence is retained under android/build/verification/ticket-python-*.
"""
import copy
import datetime as dt
import json
from pathlib import Path
import stat
import unittest
from unittest.mock import patch
import uuid
import warnings
import zipfile
import exchange
import manage
from manage import merge


def encode(data): return (json.dumps(data, ensure_ascii=False)+'\n').encode('utf-8')


def image(index=0, content=None):
    content = content if content is not None else b'\x89PNG\r\n\x1a\n'+bytes([index])
    hashed = exchange.digest(content)
    return {'name': f'{index+1:02d}-{hashed[:12]}.png', 'type': 'image/png',
            'size': len(content), 'sha256': hashed}, content

class MergeTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.root = Path(__file__).resolve().parents[2] / 'build/verification' / (
            'ticket-python-'+dt.datetime.now().strftime('%Y%m%d-%H%M%S')+'-'+uuid.uuid4().hex[:6])
        cls.root.mkdir(parents=True)

    def setUp(self):
        self.current={'format':'labtools-tickets-1','tickets':[{'id':'test','title':'Test','request':'Original','origin':'Test','created':'2026-01-01','kind':'bug','priority':'high','events':[{'id':'e1','date':'2026-01-01','author':'Test','status':'open','message':'Initial'}]}]}
        self.folder = self.root / self._testMethodName
        self.folder.mkdir()
        self.store = self.folder / 'private/tickets/history.json'

    def rich(self, attach=False):
        data = copy.deepcopy(self.current)
        data.update(format='ticket-engine-1', format_version=1, app='labtools')
        images = {}
        if attach:
            metadata, content = image()
            data['tickets'][0]['events'].append({'id': 'e2', 'date': '2026-01-02', 'author': 'Test',
                'status': 'open', 'message': 'Image jointe', 'action': 'images', 'images': [metadata]})
            images[exchange.image_path(data['tickets'][0]['id'], metadata)] = content
        return data, images

    def archive(self, data=None, images=None, edit_manifest=None, extra=(), infos=None, name='tickets.zip'):
        if data is None: data, images = self.rich(True)
        members = {'tickets.json': encode(data), **(images or {})}
        manifest = {'format': 'ticket-engine-archive', 'format_version': 1, 'app': 'labtools',
                    'files': [{'path': path, 'size': len(raw), 'sha256': exchange.digest(raw)} for path, raw in members.items()]}
        if edit_manifest: edit_manifest(manifest)
        target = self.folder / name
        with zipfile.ZipFile(target, 'w', compression=zipfile.ZIP_DEFLATED) as archive:
            archive.writestr('manifest.json', encode(manifest))
            for path, raw in members.items(): archive.writestr((infos or {}).get(path, path), raw)
            for path, raw in extra: archive.writestr(path, raw)
        return target

    def initialize(self):
        manage.save(self.current, store=self.store)
        return self.store.read_bytes(), self.store.with_name('HISTORY.md').read_bytes()

    def test_idempotent(self): self.assertEqual(self.current,merge(self.current,copy.deepcopy(self.current)))
    def test_new_reply(self):
        new=copy.deepcopy(self.current)
        new['tickets'][0]['events'].append({'id':'e2','date':'2026-01-02','author':'Test','status':'review','message':'Réponse'})
        self.assertEqual(2,len(merge(self.current,new)['tickets'][0]['events']))
        self.assertEqual(1,len(self.current['tickets'][0]['events']))
    def test_request_conflict(self):
        new=copy.deepcopy(self.current);new['tickets'][0]['request']='Autre'
        with self.assertRaises(ValueError):merge(self.current,new)
    def test_event_conflict(self):
        new=copy.deepcopy(self.current);new['tickets'][0]['events'][0]['message']='Autre'
        with self.assertRaises(ValueError):merge(self.current,new)

    def test_unknown_metadata_is_preserved_and_conflicts_are_rejected(self):
        self.current['tickets'][0]['extension'] = {'revision': 3}
        self.current['tickets'][0]['events'][0]['platform'] = 'Android'
        incoming = copy.deepcopy(self.current)
        self.assertEqual(self.current, merge(self.current, incoming))
        incoming['tickets'][0]['events'][0]['platform'] = 'Different'
        with self.assertRaises(ValueError): merge(self.current, incoming)

    def test_tool_change_preserves_original_origin_and_events(self):
        rich, _ = self.rich()
        rich['tickets'][0]['events'].append({'id':'e2','date':'2026-01-02','author':'Test',
            'status':'open','message':'Outil corrigé','action':'tool','tool':'Puissance'})
        merged = merge(self.current, rich)
        self.assertEqual('Test', merged['tickets'][0]['origin'])
        self.assertEqual('Puissance', exchange.current_origin(merged['tickets'][0]))
        self.assertEqual(self.current['tickets'][0]['events'][0], merged['tickets'][0]['events'][0])
        self.assertIn('Outil courant : Puissance', manage.render_history(merged))
        self.assertEqual(merged, merge(merged, self.current))

    def test_added_records_are_not_shared_with_the_import_object(self):
        incoming = copy.deepcopy(self.current); incoming['tickets'][0]['id'] = 'new'
        result = merge(self.current, incoming)
        result['tickets'][1]['events'][0]['message'] = 'Changed locally'
        self.assertEqual('Initial', incoming['tickets'][0]['events'][0]['message'])

    def test_direct_save_also_preserves_old_records_and_events(self):
        self.initialize()
        rich,_=self.rich()
        rich['tickets'][0]['events'].append({'id':'e2','date':'2026-01-02','author':'Test','status':'review','message':'Réponse'})
        manage.save(rich,store=self.store)
        manage.save(self.current,store=self.store)
        self.assertEqual(2,len(manage.read(self.store)['tickets'][0]['events']))
        manage.save(manage.empty_history(),store=self.store)
        self.assertEqual(1,len(manage.read(self.store)['tickets']))

    def test_direct_save_cannot_rewrite_original_request(self):
        before,history_before=self.initialize()
        changed=copy.deepcopy(self.current);changed['tickets'][0]['request']='Replacement'
        with self.assertRaises(ValueError):manage.save(changed,store=self.store)
        self.assertEqual(before,self.store.read_bytes())
        self.assertEqual(history_before,self.store.with_name('HISTORY.md').read_bytes())

    def test_optional_empty_event_fields_cannot_rewrite_the_original(self):
        incoming, _ = self.rich()
        incoming['tickets'][0]['events'][0].update(images=[])
        with self.assertRaises(ValueError): merge(self.current, incoming)
        self.current['tickets'][0]['events'][0].update(images=[])
        merged = merge(self.current, incoming)
        self.assertEqual(self.current['tickets'][0]['events'], merged['tickets'][0]['events'])

    def test_app_identity_rejects_rich_and_legacy_cross_imports(self):
        rich, _ = self.rich(); rich['app'] = 'another-app'
        with self.assertRaises(ValueError): merge(self.current, rich)
        with self.assertRaises(ValueError): exchange.validate(self.current, 'another-app')
        self.current['app']='another-app'
        with self.assertRaises(ValueError): exchange.validate(self.current)

    def test_all_vsb_image_signatures(self):
        for raw, expected in [(b'\x89PNG\r\n\x1a\n','png'), (b'\xff\xd8\xff','jpg'),
            (b'GIF87a','gif'), (b'GIF89a','gif'), (b'RIFF1234WEBP','webp')]:
            self.assertEqual(expected, exchange.image_type(raw))
        self.assertIsNone(exchange.image_type(b'<!doctype html>'))
        self.assertIsNone(exchange.image_type(b'RIFFWEBP'))

    def test_ticket_identifier_never_becomes_a_path(self):
        metadata, _ = image()
        path = exchange.image_path('../../escaped/\u00e9', metadata)
        self.assertRegex(path, r'^images/[0-9a-f]{64}/01-[0-9a-f]{12}\.png$')
        self.assertNotIn('escaped', path)

    def test_archive_import_keeps_legacy_records_images_and_local_links(self):
        previous, _ = self.initialize()
        archive = self.archive()
        result = manage.import_files([archive], store=self.store)
        self.assertEqual('ticket-engine-1', result['format'])
        self.assertEqual(self.current['tickets'][0]['events'][0], result['tickets'][0]['events'][0])
        data, images = self.rich(True)
        relative, content = next(iter(images.items()))
        self.assertEqual(content, (self.store.parent/relative).read_bytes())
        self.assertIn(relative, self.store.with_name('HISTORY.md').read_text())
        self.assertTrue(any(p.read_bytes() == previous for p in self.store.parent.glob('history-before-*.json')))
        self.assertEqual(result, manage.import_files([archive], store=self.store))
        self.assertEqual(2, len(result['tickets'][0]['events']))

    def test_kotlin_export_interoperability_when_built(self):
        fixture = Path(__file__).resolve().parents[2] / 'ticket-engine/build/interoperability/kotlin-tickets.zip'
        if not fixture.is_file(): self.skipTest('Construire les tests ticket-engine pour produire leur export ZIP.')
        incoming = exchange.read_archive(fixture)
        self.assertTrue(incoming.data['tickets'])
        self.assertTrue(incoming.images)
        merged = manage.import_files([fixture], store=self.store)
        self.assertEqual(incoming.data, merged)
        self.assertEqual(merged, manage.import_files([fixture], store=self.store))
        for relative, content in incoming.images.items():
            self.assertEqual(content, (self.store.parent/relative).read_bytes())

    def test_json_with_images_requires_existing_exact_local_files(self):
        before, history_before = self.initialize()
        data, images = self.rich(True)
        target = self.folder/'incoming.json'; target.write_bytes(encode(data))
        with self.assertRaises(ValueError): manage.import_files([target], store=self.store)
        self.assertEqual(before, self.store.read_bytes())
        self.assertEqual(history_before, self.store.with_name('HISTORY.md').read_bytes())
        self.assertFalse((self.store.parent/'images').exists())
        for name, content in images.items():
            image_file = self.store.parent/name; image_file.parent.mkdir(parents=True); image_file.write_bytes(content)
        self.assertEqual(data, manage.import_files([target], store=self.store))

    def test_manifest_hash_mismatch_is_rejected(self):
        archive = self.archive(edit_manifest=lambda m: m['files'][0].update(sha256='0'*64))
        with self.assertRaises(ValueError): exchange.read_archive(archive)

    def test_image_signature_is_checked_even_when_all_hashes_match(self):
        data, _ = self.rich(True)
        metadata, content = image(content=b'not-a-png')
        data['tickets'][0]['events'][1]['images'] = [metadata]
        archive = self.archive(data, {exchange.image_path('test',metadata): content})
        with self.assertRaises(ValueError): exchange.read_archive(archive)

    def test_zip_paths_never_escape_or_accept_backslashes(self):
        for index, unsafe in enumerate(['../escape', '/absolute', 'images\\escape', 'images/a/../../escape']):
            archive = self.archive(extra=[(unsafe,b'bad')], name=f'unsafe-{index}.zip')
            with self.assertRaises(ValueError): exchange.read_archive(archive)

    def test_zip_nul_filename_is_rejected(self):
        path = self.archive()
        raw = path.read_bytes().replace(b'tickets.json', b'tickets.j\x00on')
        path.write_bytes(raw)
        with self.assertRaises(ValueError): exchange.read_archive(path)

    def test_zip_symlink_is_rejected(self):
        info = zipfile.ZipInfo('tickets.json'); info.create_system=3
        info.external_attr=(stat.S_IFLNK|0o777)<<16
        archive = self.archive(infos={'tickets.json': info})
        with self.assertRaises(ValueError): exchange.read_archive(archive)

    def test_duplicate_zip_entries_are_rejected(self):
        with warnings.catch_warnings():
            warnings.simplefilter('ignore', UserWarning)
            archive = self.archive(extra=[('tickets.json',b'{}')])
        with self.assertRaises(ValueError): exchange.read_archive(archive)

    def test_manifest_exact_membership_is_required(self):
        archive = self.archive(edit_manifest=lambda m: m['files'].pop())
        with self.assertRaises(ValueError): exchange.read_archive(archive)

    def test_missing_referenced_image_is_rejected(self):
        data, _ = self.rich(True)
        archive = self.archive(data, {})
        with self.assertRaises(ValueError): exchange.read_archive(archive)

    def test_unreferenced_image_is_rejected(self):
        data, images = self.rich(True)
        data['tickets'][0]['events'].pop()
        archive = self.archive(data, images)
        with self.assertRaises(ValueError): exchange.read_archive(archive)

    def test_duplicate_manifest_members_are_rejected(self):
        archive = self.archive(edit_manifest=lambda m: m['files'].append(copy.deepcopy(m['files'][0])))
        with self.assertRaises(ValueError): exchange.read_archive(archive)

    def test_outer_and_inner_application_identity_are_checked(self):
        outer = self.archive(edit_manifest=lambda m: m.update(app='other'))
        with self.assertRaises(ValueError): exchange.read_archive(outer)
        data, images = self.rich(True); data['app']='other'
        inner = self.archive(data, images, name='inner.zip')
        with self.assertRaises(ValueError): exchange.read_archive(inner)

    def test_image_size_and_count_boundaries(self):
        data, _ = self.rich(True)
        data['tickets'][0]['events'][1]['images'][0]['size']=exchange.MAX_IMAGE+1
        with self.assertRaises(ValueError): exchange.validate(data)
        data['tickets'][0]['events'][1]['images']=[image(i)[0] for i in range(13)]
        with self.assertRaises(ValueError): exchange.validate(data)
        data['tickets'][0]['events'][1]['images'].pop()
        self.assertEqual(data, exchange.validate(data))

    def test_archive_entry_size_count_and_total_are_bounded(self):
        archive = self.archive()
        with patch.object(exchange,'MAX_ENTRIES',2), self.assertRaises(ValueError): exchange.read_archive(archive)
        with patch.object(exchange,'MAX_IMAGE',8), self.assertRaises(ValueError): exchange.read_archive(archive)
        with patch.object(exchange,'MAX_ARCHIVE',archive.stat().st_size-1), self.assertRaises(ValueError): exchange.read_archive(archive)
        with patch.object(exchange,'MAX_JSON',10), self.assertRaises(ValueError): exchange.read_archive(archive)

    def test_archive_uncompressed_total_is_bounded_independently(self):
        data, images = self.rich(True); data['tickets'][0]['request']='A'*8000
        archive = self.archive(data, images)
        limit = archive.stat().st_size+100
        with zipfile.ZipFile(archive) as zipped:
            self.assertLess(limit, sum(info.file_size for info in zipped.infolist()))
        with patch.object(exchange,'MAX_ARCHIVE',limit), self.assertRaises(ValueError): exchange.read_archive(archive)

    def test_later_invalid_import_cannot_partially_commit_first_file(self):
        before, history_before = self.initialize()
        valid = self.archive()
        invalid = self.folder/'bad.json'; invalid.write_bytes(b'{broken')
        with self.assertRaises(ValueError): manage.import_files([valid, invalid], store=self.store)
        self.assertEqual(before, self.store.read_bytes())
        self.assertEqual(history_before, self.store.with_name('HISTORY.md').read_bytes())
        self.assertFalse((self.store.parent/'images').exists())

    def test_local_image_collision_preserves_history_and_file(self):
        before, history_before = self.initialize()
        data, images = self.rich(True)
        relative = next(iter(images)); target=self.store.parent/relative
        target.parent.mkdir(parents=True); target.write_bytes(b'different previous file')
        with self.assertRaises(ValueError): manage.import_files([self.archive(data,images)], store=self.store)
        self.assertEqual(b'different previous file',target.read_bytes())
        self.assertEqual(before,self.store.read_bytes())
        self.assertEqual(history_before,self.store.with_name('HISTORY.md').read_bytes())

    def test_local_symbolic_image_directory_is_never_followed(self):
        before, _ = self.initialize()
        elsewhere=self.folder/'elsewhere'; elsewhere.mkdir()
        (self.store.parent/'images').symlink_to(elsewhere, target_is_directory=True)
        with self.assertRaises(ValueError): manage.import_files([self.archive()], store=self.store)
        self.assertEqual(before,self.store.read_bytes())
        self.assertEqual([],list(elsewhere.iterdir()))

    def test_conflicting_image_metadata_is_rejected_across_events(self):
        data, _ = self.rich(True)
        conflicting=copy.deepcopy(data['tickets'][0]['events'][1]);conflicting['id']='e3'
        old=conflicting['images'][0]['sha256']
        conflicting['images'][0]['sha256']=old[:-1]+('0' if old[-1]!='0' else '1')
        data['tickets'][0]['events'].append(conflicting)
        with self.assertRaises(ValueError): exchange.validate(data)

    def test_commit_failure_restores_derived_view_and_preserves_registry(self):
        before, history_before = self.initialize()
        real_replace=manage.os.replace
        def replacement(source,target):
            if Path(target)==self.store: raise OSError('Simulated commit failure')
            return real_replace(source,target)
        with patch.object(manage.os,'replace',side_effect=replacement), self.assertRaises(OSError):
            manage.import_files([self.archive()],store=self.store)
        self.assertEqual(before,self.store.read_bytes())
        self.assertEqual(history_before,self.store.with_name('HISTORY.md').read_bytes())

    def test_invalid_json_keys_versions_and_types_are_rejected(self):
        with self.assertRaises(ValueError): exchange.decode_json(b'{"format":1,"format":2}')
        with self.assertRaises(ValueError): exchange.decode_json(b'{"n":NaN}')
        with self.assertRaises(ValueError): exchange.decode_json(b'{"n":1e999}')
        with self.assertRaises(ValueError): exchange.decode_json(b'{"s":"\\ud800"}')
        with self.assertRaises(ValueError): exchange.decode_json(b'['*201+b'0'+b']'*201)
        rich,_=self.rich();rich['format_version']=True
        with self.assertRaises(ValueError): exchange.validate(rich)
        rich,_=self.rich();rich['tickets'][0]['events'][0]['action']=None
        with self.assertRaises(ValueError): exchange.validate(rich)
        rich,_=self.rich();rich['tickets'][0]['events'][0]['status']={}
        with self.assertRaises(ValueError): exchange.validate(rich)

    def test_text_limit_matches_utf16_android_and_rejects_broken_unicode(self):
        data,_=self.rich();data['tickets'][0]['request']='\U0001f4f7'*5000
        self.assertEqual(data,exchange.validate(data))
        data['tickets'][0]['request']+='\U0001f4f7'
        with self.assertRaises(ValueError): exchange.validate(data)
        data['tickets'][0]['request']='Valid request'
        data['tickets'][0]['id']='broken\ud800'
        with self.assertRaises(ValueError): exchange.validate(data)

    def test_unknown_action_and_malformed_tool_event_are_rejected(self):
        rich,_=self.rich();event=rich['tickets'][0]['events'][0]
        event['action']='delete'
        with self.assertRaises(ValueError): exchange.validate(rich)
        event['action']='tool';event['tool']=' '
        with self.assertRaises(ValueError): exchange.validate(rich)

if __name__=='__main__': unittest.main()
