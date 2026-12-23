"""Sources of what people say that need a key, so they can only be read by the 15-minute job, never by the page.
Each one answers rows {t, lon, lat, kind}. No name, handle, text or address is kept.
Not connected yet: with no key they raise NotConnected, and the page shows "Not connected".

To connect one: get its key and read its terms, write read_x or read_reddit below, put the key in the
repository's secrets, then delete `off` for it in site/js/people.js.
A post without a place cannot go on a map: use the place the platform itself gives, or a street crossing named
in the text that site/js/search.js can find, and drop the rest."""
import os

class NotConnected(Exception): pass

def read_x(since):
    if not os.environ.get('X_BEARER'): raise NotConnected('X needs a paid key (X_BEARER)')
    raise NotConnected('X has a key but no reader yet')

def read_reddit(since):
    if not (os.environ.get('REDDIT_ID') and os.environ.get('REDDIT_SECRET')): raise NotConnected('Reddit needs a key (REDDIT_ID, REDDIT_SECRET)')
    raise NotConnected('Reddit has a key but no reader yet')

SOURCES = {'x': read_x, 'reddit': read_reddit}
def read_all(since):
    rows, off = {}, {}
    for k, f in SOURCES.items():
        try: rows[k] = f(since)
        except NotConnected as e: off[k] = str(e)
    return rows, off
