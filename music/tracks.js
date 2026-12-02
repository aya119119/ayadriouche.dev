// The songs behind the little album disc in "My universe".
//
// To change or add a song:
//   1. In Spotify: Share → Copy Song Link, e.g.
//      https://open.spotify.com/track/3DzWFxyzsAVblVNndiU9CW?si=...
//      The id is the part after /track/ and before the "?".
//   2. Add an entry below with that id, the title and the artist.
//   3. For the cover, open https://open.spotify.com/oembed?url=<song link>
//      in a browser and copy "thumbnail_url".
//
// The first song is the one shown on the disc when the page loads.

export const tracks = [
  {
    id: '3DzWFxyzsAVblVNndiU9CW',
    title: 'i saw you',
    artist: 'Fred again..',
    cover: 'https://i.scdn.co/image/ab67616d00001e029574df129a4a2f4fa4990286'
  },
  {
    id: '2JBLYcfNM9XDWpXp4099l0',
    title: 'The Feeling',
    artist: 'White House',
    cover: 'https://i.scdn.co/image/ab67616d00001e02f861d767e86b676612b7292b'
  },
  {
    id: '7p6lz0cjRukXzHxOopaBZj',
    title: 'Victory Lap Five',
    artist: 'Fred again.., Skepta & more',
    cover: 'https://i.scdn.co/image/ab67616d00001e024018b70099d433d9c8aabb12'
  }
];
