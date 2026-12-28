"""Portable validation and exchange of append-only ticket histories and image archives.

Image signatures, filenames and limits are adapted from ℓouis's vers-sans-blason
android/.../phone/PhoneBundle.kt (TicketImages) and tickets.py, read-only sources.
The archive/event contract is shared with android/ticket-engine/README.md.
"""
from dataclasses import dataclass
from hashlib import sha256
import copy
import json
import math
from pathlib import Path
import re
import stat
import zipfile

APP_KEY = 'labtools'  # Stable identity of existing exports, independent of display name.
STATUSES = {'open', 'progress', 'review', 'closed'}
MAX_JSON = 4_000_000
MAX_IMAGE = 10 * 1024 * 1024
MAX_IMAGES = 12
MAX_ARCHIVE = 256 * 1024 * 1024
MAX_ENTRIES = 1000
IMAGE_NAME = re.compile(r'\d{2}-[0-9a-f]{12}\.(?:png|jpg|gif|webp)', re.ASCII)
DIGEST = re.compile(r'[0-9a-f]{64}')
IMAGE_PATH = re.compile(r'images/[0-9a-f]{64}/\d{2}-[0-9a-f]{12}\.(?:png|jpg|gif|webp)', re.ASCII)
TYPES = {'png': 'image/png', 'jpg': 'image/jpeg', 'gif': 'image/gif', 'webp': 'image/webp'}


def digest(data):
    return sha256(data).hexdigest()


def image_type(data):
    """Same bounded signature recognition as VSB; this is not an image decoder."""
    if data.startswith(b'\x89PNG\r\n\x1a\n'): return 'png'
    if data.startswith(b'\xff\xd8\xff'): return 'jpg'
    if data.startswith((b'GIF87a', b'GIF89a')): return 'gif'
    if data.startswith(b'RIFF') and data[8:12] == b'WEBP': return 'webp'
    return None


def _text(value):
    if not isinstance(value, str) or not value.strip(): return False
    try: return len(value.encode('utf-16-le')) // 2 <= 10000
    except UnicodeEncodeError: return False


def validate_image(image):
    if not isinstance(image, dict) or set(image) != {'name', 'type', 'size', 'sha256'}:
        raise ValueError('Métadonnées d’image invalides.')
    if not isinstance(image['name'], str) or not IMAGE_NAME.fullmatch(image['name']):
        raise ValueError('Nom d’image invalide.')
    if not isinstance(image['sha256'], str) or not DIGEST.fullmatch(image['sha256']):
        raise ValueError('Empreinte d’image invalide.')
    if image['name'][3:15] != image['sha256'][:12]:
        raise ValueError('Le nom ne correspond pas à l’empreinte d’image.')
    if type(image['size']) is not int or not 1 <= image['size'] <= MAX_IMAGE:
        raise ValueError('Image trop lourde ou taille invalide.')
    if TYPES[image['name'].rsplit('.', 1)[1]] != image['type']:
        raise ValueError('Type d’image incompatible avec son nom.')
    return image


def verify_image(image, content):
    validate_image(image)
    if (len(content) != image['size'] or digest(content) != image['sha256']
            or TYPES.get(image_type(content)) != image['type']):
        raise ValueError('Contenu d’image différent de ses métadonnées : ' + image['name'])


def image_path(ticket_id, image):
    validate_image(image)
    return 'images/' + digest(ticket_id.encode('utf-8')) + '/' + image['name']


def ordered_events(ticket):
    return sorted(ticket['events'], key=lambda event: (event['date'], event['id']))


def current_origin(ticket):
    return next((e['tool'] for e in reversed(ordered_events(ticket)) if e.get('action') == 'tool'), ticket['origin'])


def validate(data, app_key=APP_KEY):
    if not isinstance(data, dict) or not isinstance(data.get('tickets'), list):
        raise ValueError('Format de tickets inconnu.')
    if data.get('format') == 'labtools-tickets-1':
        if app_key != APP_KEY or ('app' in data and data['app'] != app_key):
            raise ValueError('Historique d’une autre application.')
    elif data.get('format') == 'ticket-engine-1':
        if type(data.get('format_version')) is not int or data['format_version'] != 1:
            raise ValueError('Version de tickets inconnue.')
        if data.get('app') != app_key:
            raise ValueError('Historique d’une autre application.')
    else:
        raise ValueError('Format de tickets inconnu.')
    if len(data['tickets']) > 1000:
        raise ValueError('Trop de tickets.')
    seen = set()
    for ticket in data['tickets']:
        if not isinstance(ticket, dict): raise ValueError('Ticket invalide.')
        for key in ['id', 'title', 'request', 'origin', 'created']:
            if not _text(ticket.get(key)): raise ValueError('Champ de ticket invalide : ' + key)
        if ticket['id'] in seen: raise ValueError('Identifiant de ticket répété.')
        seen.add(ticket['id'])
        if ticket.get('kind') not in ['bug', 'suggestion'] or ticket.get('priority') not in ['low', 'medium', 'high']:
            raise ValueError('Type ou priorité invalide.')
        events = ticket.get('events')
        if not isinstance(events, list) or not 1 <= len(events) <= 500:
            raise ValueError('Historique invalide.')
        event_ids, images = set(), {}
        for event in events:
            if not isinstance(event, dict): raise ValueError('Événement invalide.')
            for key in ['id', 'date', 'author', 'message']:
                if not _text(event.get(key)): raise ValueError('Événement incomplet : ' + key)
            if event['id'] in event_ids or not isinstance(event.get('status'), str) or event['status'] not in STATUSES:
                raise ValueError('Événement invalide.')
            event_ids.add(event['id'])
            action = event.get('action')
            attached = event.get('images', [])
            if any(key in event and not isinstance(event[key], str) for key in ['action', 'tool']):
                raise ValueError('Action ou outil invalide.')
            if action not in [None, 'tool', 'images'] or not isinstance(attached, list):
                raise ValueError('Action de ticket inconnue.')
            if action == 'tool':
                if not _text(event.get('tool')) or attached: raise ValueError('Changement d’outil invalide.')
            elif event.get('tool') is not None:
                raise ValueError('Outil sans événement de changement.')
            if (action == 'images') != bool(attached):
                raise ValueError('Pièces jointes invalides.')
            names = set()
            for image in attached:
                validate_image(image)
                name = image['name']
                if name in names: raise ValueError('Image répétée dans un événement.')
                names.add(name)
                if name in images and images[name] != image:
                    raise ValueError('Métadonnées divergentes pour une image.')
                images[name] = image
        if len(images) > MAX_IMAGES: raise ValueError('12 images au plus par ticket.')
    return data


def referenced_images(data):
    return {image_path(ticket['id'], image): image
            for ticket in data['tickets'] for event in ticket['events']
            for image in event.get('images', [])}


def merge(current, incoming, app_key=APP_KEY):
    validate(current, app_key); validate(incoming, app_key)
    combined = copy.deepcopy(current)
    if incoming['format'] == 'ticket-engine-1':
        combined.update(format='ticket-engine-1', format_version=1, app=app_key)
    by_id = {t['id']: t for t in combined['tickets']}
    for fresh in incoming['tickets']:
        if fresh['id'] not in by_id:
            added = copy.deepcopy(fresh)
            combined['tickets'].append(added); by_id[added['id']] = added
            continue
        held = by_id[fresh['id']]
        if {k: v for k, v in held.items() if k != 'events'} != {k: v for k, v in fresh.items() if k != 'events'}:
            raise ValueError('Conflit : demande originale différente pour ' + fresh['id'])
        events = {e['id']: e for e in held['events']}
        for event in fresh['events']:
            if event['id'] in events and events[event['id']] != event:
                raise ValueError('Conflit dans un événement de ' + fresh['id'])
            if event['id'] not in events:
                copied = copy.deepcopy(event)
                held['events'].append(copied); events[event['id']] = copied
        held['events'].sort(key=lambda e: (e['date'], e['id']))
    return validate(combined, app_key)


def _object(pairs):
    result = {}
    for key, value in pairs:
        if key in result: raise ValueError('Clé JSON répétée : ' + key)
        result[key] = value
    return result


def decode_json(content):
    if len(content) > MAX_JSON: raise ValueError('JSON trop volumineux.')
    def invalid_constant(value): raise ValueError('Nombre JSON invalide : ' + value)
    def checked(value, depth=0):
        if depth > 200: raise ValueError('JSON trop imbriqué.')
        if isinstance(value, str): value.encode('utf-8')
        elif isinstance(value, float) and not math.isfinite(value):
            raise ValueError('Nombre JSON non fini.')
        elif isinstance(value, list):
            for item in value: checked(item, depth+1)
        elif isinstance(value, dict):
            for key, item in value.items(): checked(key, depth); checked(item, depth+1)
        return value
    try:
        return checked(json.loads(content.decode('utf-8'), object_pairs_hook=_object, parse_constant=invalid_constant))
    except (UnicodeError, json.JSONDecodeError, RecursionError) as error:
        raise ValueError('JSON UTF-8 invalide.') from error


def bounded_file(path, limit):
    path = Path(path)
    if path.stat().st_size > limit: raise ValueError('Fichier trop grand : ' + path.name)
    with path.open('rb') as stream:
        content = stream.read(limit + 1)
    if len(content) > limit: raise ValueError('Fichier trop grand : ' + path.name)
    return content


@dataclass
class Imported:
    data: dict
    images: dict


def read_json(path, app_key=APP_KEY):
    return validate(decode_json(bounded_file(path, MAX_JSON)), app_key)


def _member(archive, info, limit):
    if info.file_size > limit: raise ValueError('Entrée ZIP trop grande : ' + info.filename)
    with archive.open(info) as stream:
        content = stream.read(limit + 1)
    if len(content) > limit or len(content) != info.file_size:
        raise ValueError('Taille ZIP incohérente : ' + info.filename)
    return content


def read_archive(path, app_key=APP_KEY):
    if Path(path).stat().st_size > MAX_ARCHIVE: raise ValueError('Archive trop grande.')
    try:
        with zipfile.ZipFile(path) as archive:
            infos = archive.infolist()
            if len(infos) > MAX_ENTRIES: raise ValueError('Trop d’entrées dans le ZIP.')
            names, members, total = set(), {}, 0
            for info in infos:
                name = info.filename
                if info.orig_filename != name or '\x00' in name:
                    raise ValueError('Nom ZIP ambigu.')
                if name in names: raise ValueError('Entrée ZIP répétée : ' + name)
                names.add(name)
                if name not in ['manifest.json', 'tickets.json'] and not IMAGE_PATH.fullmatch(name):
                    raise ValueError('Chemin ZIP non autorisé : ' + name)
                mode = stat.S_IFMT(info.external_attr >> 16)
                if info.is_dir() or mode not in [0, stat.S_IFREG] or info.flag_bits & 1:
                    raise ValueError('Lien, dossier ou entrée chiffrée refusé : ' + name)
                total += info.file_size
                if total > MAX_ARCHIVE: raise ValueError('Contenu décompressé trop volumineux.')
                members[name] = info
            if not {'manifest.json', 'tickets.json'} <= names:
                raise ValueError('Manifeste ou tickets manquants.')
            manifest = decode_json(_member(archive, members['manifest.json'], MAX_JSON))
            if (not isinstance(manifest, dict) or manifest.get('format') != 'ticket-engine-archive'
                    or type(manifest.get('format_version')) is not int or manifest['format_version'] != 1
                    or manifest.get('app') != app_key or not isinstance(manifest.get('files'), list)):
                raise ValueError('Manifeste de tickets incompatible avec cette application.')
            listed = {}
            for item in manifest['files']:
                if not isinstance(item, dict) or not isinstance(item.get('path'), str):
                    raise ValueError('Entrée de manifeste invalide.')
                name = item['path']
                if (name in listed or name not in names - {'manifest.json'}
                        or type(item.get('size')) is not int or item['size'] < 0
                        or not isinstance(item.get('sha256'), str) or not DIGEST.fullmatch(item['sha256'])):
                    raise ValueError('Liste du manifeste invalide.')
                listed[name] = item
            if set(listed) != names - {'manifest.json'}:
                raise ValueError('La liste du manifeste ne correspond pas au ZIP.')
            content = {}
            for name, expected in listed.items():
                raw = _member(archive, members[name], MAX_JSON if name == 'tickets.json' else MAX_IMAGE)
                if len(raw) != expected['size'] or digest(raw) != expected['sha256']:
                    raise ValueError('Empreinte ou taille ZIP incorrecte : ' + name)
                content[name] = raw
            data = validate(decode_json(content.pop('tickets.json')), app_key)
            referenced = referenced_images(data)
            if set(content) != set(referenced):
                raise ValueError('Images absentes ou sans référence dans le ZIP.')
            for name, metadata in referenced.items(): verify_image(metadata, content[name])
            return Imported(data, content)
    except (zipfile.BadZipFile, RuntimeError, NotImplementedError, EOFError) as error:
        raise ValueError('Archive ZIP illisible.') from error


def read_input(path, app_key=APP_KEY):
    path = Path(path)
    if zipfile.is_zipfile(path): return read_archive(path, app_key)
    return Imported(read_json(path, app_key), {})
