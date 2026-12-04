import { useState, useEffect } from 'react';
import Tracks from '../tracks/tracks';
import { getPlaylistTracks } from '../../spotify/spotifyApi';

const Playlist = (props) => {
  const { id, name, image, trackCount, accessToken } = props;
  const [tracks, setTracks] = useState([]);
  const [showTracks, setShowTracks] = useState(false);

  useEffect(() => {
    getPlaylistTracks(accessToken, id)
      .then((data) => setTracks(data.items))
      .catch((err) => console.log(err));
  }, [accessToken, id]);

  return (
    <div>
      <section className='playlist-render' onClick={() => setShowTracks(!showTracks)}>
        <img src={image?.url} alt={name} />
        <section className='playlist-info'>
          <h3>{name}</h3>
          <p>{trackCount} tracks</p>
        </section>
      </section>
      {showTracks ? (
        <div>
          {tracks.map(tracks => (
            <Tracks
              key={tracks.track.id}
              trId={tracks.track.id}
              trName={tracks.track.name}
              addTrack={props.addTrack}
              trUri={tracks.track.uri}
              artist={tracks.track.artists[0].name}
              trImg={tracks.track.album.images[0].url}
            />
          ))}
        </div>
      )

        : null}
    </div>
  );
};

export default Playlist;
