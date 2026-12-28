#!/usr/bin/env python3
"""Local append-only ticket history and validated JSON/ZIP exchange.
No desktop application, server or synchronization. Records and images stay in private/.
"""
import argparse
import datetime as dt
from contextlib import contextmanager
import fcntl
import json
import os
from pathlib import Path
import uuid
from exchange import (APP_KEY, STATUSES, MAX_JSON, MAX_IMAGE, bounded_file, current_origin,
                      image_path, merge, ordered_events, read_input,
                      read_json, referenced_images, validate, verify_image)

ROOT = Path(__file__).resolve().parents[3]
STORE = ROOT / 'private/tickets/history.json'
def read(path, app_key=APP_KEY):
    """Historical helper: read the records; archive imports use import_files instead."""
    return read_json(path, app_key)


def empty_history(app_key=APP_KEY):
    if app_key == APP_KEY: return {'format': 'labtools-tickets-1', 'tickets': []}
    return {'format': 'ticket-engine-1', 'format_version': 1, 'app': app_key, 'tickets': []}


def _safe_path(base, relative):
    """Never follow local symlinks while placing an imported image or registry."""
    base, relative = Path(base), Path(relative)
    if relative.is_absolute() or any(part in ['.', '..'] for part in relative.parts):
        raise ValueError('Chemin local invalide.')
    if base.is_symlink(): raise ValueError('Dossier de tickets symbolique refusé.')
    current = base
    for part in relative.parts:
        current = current / part
        if current.is_symlink(): raise ValueError('Lien symbolique refusé : ' + str(current))
        if current != base / relative and current.exists() and not current.is_dir():
            raise ValueError('Un parent du fichier n’est pas un dossier.')
    return current


@contextmanager
def _locked(store):
    store = Path(store)
    store.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    path = _safe_path(store.parent, '.history.lock')
    descriptor = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_NOFOLLOW, 0o600)
    with os.fdopen(descriptor, 'wb') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        yield


def _new_file(path, content):
    descriptor = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
    with os.fdopen(descriptor, 'wb') as output:
        output.write(content); output.flush(); os.fsync(output.fileno())


def render_history(data, app_key=APP_KEY):
    labels={'open':'Ouvert','progress':'En cours','review':'À relire','closed':'Fermé'}
    display = 'lab-in-pocket' if app_key == APP_KEY else app_key
    lines=['# Historique des demandes — '+display,'','## État courant','',
           f"{len(data['tickets'])} demandes ; les messages et pièces jointes sont conservés ci-dessous.",'']
    for ticket in data['tickets'][:45]:
        last=ordered_events(ticket)[-1]
        lines.append(f"- {ticket['title']} ({ticket['id']}) : {labels[last['status']]} · {current_origin(ticket)}")
    if len(data['tickets']) > 45: lines.append(f"- {len(data['tickets'])-45} autres demandes : voir les sections complètes ci-dessous.")
    lines += ['','## Demandes et réponses','']
    for ticket in data['tickets']:
        lines += ['### '+ticket['title']+' · '+ticket['id'],'',ticket['request'],'',
                  'Outil courant : '+current_origin(ticket)+'. Origine initiale : '+ticket['origin']+'.','']
        for event in ordered_events(ticket):
            lines += [f"- {event['date']} — {event['author']} — {labels[event['status']]} : {event['message']}"]
            if event.get('action') == 'tool': lines += ['  Outil → '+event['tool']]
            for image in event.get('images', []):
                lines += ['  [Image '+image['name']+']('+image_path(ticket['id'], image)+')']
        lines += ['']
    return '\n'.join(lines)


def _save(data, store, incoming_images=None, app_key=APP_KEY):
    """The atomic registry replacement is the commit point, after complete validation.

    Image files are append-only. On an I/O failure before commit, valid newly
    written but unreferenced images may remain; no old record or image is lost.
    """
    store = Path(store); incoming_images = incoming_images or {}
    _safe_path(store.parent, store.name)
    validate(data, app_key)
    if store.exists():
        if not store.is_file(): raise ValueError('Registre non régulier.')
        data = merge(read_json(store, app_key), data, app_key)
    encoded = (json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False)+'\n').encode('utf-8')
    if len(encoded) > MAX_JSON: raise ValueError('Historique trop volumineux.')
    history = render_history(data, app_key).encode('utf-8')
    history_path = _safe_path(store.parent, 'HISTORY.md')
    required = referenced_images(data)
    if set(incoming_images) - set(required): raise ValueError('Image importée sans référence.')
    destinations = {}
    # All collisions and missing bytes are checked before creating any image.
    for relative, metadata in required.items():
        target = _safe_path(store.parent, relative)
        if relative in incoming_images: verify_image(metadata, incoming_images[relative])
        if target.exists():
            if not target.is_file(): raise ValueError('Destination image non régulière.')
            verify_image(metadata, bounded_file(target, MAX_IMAGE))
        elif relative not in incoming_images:
            raise ValueError('Pièce jointe manquante : importez le ZIP contenant ' + metadata['name'])
        else:
            destinations[relative] = target
    if store.exists() and not store.is_file(): raise ValueError('Registre non régulier.')
    if history_path.exists() and not history_path.is_file(): raise ValueError('Vue historique non régulière.')
    previous = bounded_file(store, MAX_JSON) if store.exists() else None
    previous_history = (history_path.read_bytes() if history_path.exists()
                        else render_history(read_json(store, app_key) if store.exists() else empty_history(app_key), app_key).encode('utf-8'))
    store.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    stamp = dt.datetime.now().strftime('%Y%m%d-%H%M%S-%f')+'-'+uuid.uuid4().hex[:8]
    if previous is not None:
        backup = _safe_path(store.parent, 'history-before-'+stamp+'.json')
        _new_file(backup, previous)
        if backup.read_bytes() != previous: raise OSError('Sauvegarde du registre différente.')
    pending = _safe_path(store.parent, '.history-pending-'+stamp+'.json')
    pending_history = _safe_path(store.parent, '.history-pending-'+stamp+'.md')
    _new_file(pending, encoded); _new_file(pending_history, history)
    for relative, target in destinations.items():
        target.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
        _safe_path(store.parent, relative)
        try: _new_file(target, incoming_images[relative])
        except FileExistsError: pass  # A same-content concurrent retry is harmless.
        verify_image(required[relative], bounded_file(target, MAX_IMAGE))
    # Prepare the derived view, then commit the authoritative JSON atomically.
    os.replace(pending_history, history_path)
    try:
        os.replace(pending, store)
    except OSError:
        restored = _safe_path(store.parent, '.history-restore-'+stamp+'.md')
        _new_file(restored, previous_history)
        os.replace(restored, history_path)
        raise


def save(data, store=None, incoming_images=None, app_key=APP_KEY):
    store = Path(store) if store is not None else STORE
    with _locked(store): _save(data, store, incoming_images, app_key)


def _merged_files(current, paths, app_key):
    images = {}
    combined = current
    for path in paths:
        incoming = read_input(path, app_key)
        combined = merge(combined, incoming.data, app_key)
        for relative, content in incoming.images.items():
            if relative in images and images[relative] != content:
                raise ValueError('Images divergentes entre deux imports.')
            images[relative] = content
    return combined, images


def import_files(paths, store=None, app_key=APP_KEY):
    store = Path(store) if store is not None else STORE
    with _locked(store):
        current = read_json(store, app_key) if store.exists() else empty_history(app_key)
        combined, images = _merged_files(current, paths, app_key)
        _save(combined, store, images, app_key)
        return combined

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--app', default=APP_KEY, help='Identité stable de l’application (défaut : labtools).')
    commands=parser.add_subparsers(dest='command',required=True)
    commands.add_parser('list')
    p=commands.add_parser('merge');p.add_argument('files',nargs='+',type=Path)
    p=commands.add_parser('add');p.add_argument('--title',required=True);p.add_argument('--request',required=True);p.add_argument('--origin',default='Conversation');p.add_argument('--kind',default='suggestion',choices=['bug','suggestion']);p.add_argument('--priority',default='medium',choices=['low','medium','high'])
    p=commands.add_parser('respond');p.add_argument('id');p.add_argument('--status',required=True,choices=sorted(STATUSES));p.add_argument('--message',required=True);p.add_argument('--author',default='Codex',help='Qui répond (défaut : Codex).')
    args=parser.parse_args()
    if args.command=='list':
        data=read_json(STORE,args.app) if STORE.exists() else empty_history(args.app)
    else:
        with _locked(STORE):
            data=read_json(STORE,args.app) if STORE.exists() else empty_history(args.app)
            images={}
            now=dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds')
            if args.command=='merge':
                data,images=_merged_files(data,args.files,args.app)
            elif args.command=='add':
                ticket={'id':'LT-'+uuid.uuid4().hex[:12],'title':args.title,'request':args.request,'origin':args.origin,'created':now,'kind':args.kind,'priority':args.priority,'events':[]}
                ticket['events'].append({'id':str(uuid.uuid4()),'date':now,'author':'Utilisateur','status':'open','message':'Demande enregistrée.'})
                data['tickets'].append(ticket)
            elif args.command=='respond':
                ticket=next(t for t in data['tickets'] if t['id']==args.id)
                # Dates have one-second resolution and ties sort by a random id: a reply
                # written in the same second as the request could sort before it and leave
                # the ticket « open ». A reply is dated strictly after the last event.
                last=max((e['date'] for e in ticket['events']),default='')
                if last and now<=last:
                    now=(dt.datetime.fromisoformat(last)+dt.timedelta(seconds=1)).isoformat(timespec='seconds')
                ticket['events'].append({'id':str(uuid.uuid4()),'date':now,'author':args.author,'status':args.status,'message':args.message})
            _save(data,STORE,images,args.app)
    for ticket in data['tickets']:
        print(ticket['id'],ticket['title'],ordered_events(ticket)[-1]['status'])

if __name__=='__main__': main()
