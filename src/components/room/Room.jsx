import { useEffect, useState, useCallback, useRef } from 'react'
import { connect } from 'react-redux'
import { useParams, useNavigate } from 'react-router'
import io from 'socket.io-client'
import Player from '../player/Player'
import Playlist from '../playlist/playlist'
import Header from '../header/Header'
import axios from 'axios'
import Chat from '../chat/Chat'
import config from '../../config'
import * as spotifyApi from '../../spotify/spotifyApi'

const Room = (props) => {
  const navigate = useNavigate()
  const [userPlaylists, setUserPlaylists] = useState([])
  const [showPlaylists, setShowPlaylists] = useState(false)
  const [roomInfo, setRoomInfo] = useState({})
  const [isRoomAdmin, setIsRoomAdmin] = useState(false)
  const { user_id, display_name } = props.localUser
  const { id: room_id } = useParams()
  const { accessToken, user, localUser } = props
  const [queue, setQueue] = useState([])
  const [email, setEmail] = useState('')
  const roomUrl = `${config.baseUrl}/room/${room_id}`
  const initialTrUri = queue[0]?.trUri ?? ''
  const [socket, setSocket] = useState(null)
  const [roomUsers, setRoomUsers] = useState([])
  const accessTokenRef = useRef(accessToken)

  const getUserPlaylists = useCallback(() => {
    spotifyApi
      .getUserPlaylists(accessToken, user.id)
      .then(setUserPlaylists)
      .catch((err) => console.log(err))
  }, [accessToken, user.id])


  const handleAddTrack = (trUri, trId, trName, artist, trImg) => {
    socket.emit('queue', {
      trUri,
      trId,
      trName,
      artist,
      trImg,
      username: display_name,
      roomId: room_id,
      queue
    })
  }

  const handleDeleteRoom = () => {
    axios
      .delete(`/api/room/${room_id}`)
      .then(() => {
        navigate('/Dash')
      })
      .catch((err) => console.log(err))
  }

  useEffect(() => {
    accessTokenRef.current = accessToken
  }, [accessToken])

  useEffect(() => {
    axios
      .get(`/api/room/${room_id}`)
      .then((res) => {
        setRoomInfo(res.data)
        if (user_id === res.data.created_by) {
          setIsRoomAdmin(true)
        }
      })
      .catch((err) => console.log(err))

    axios
      .post(`/api/joinroom/`, { room_id })
      .then()
      .catch((err) => console.log(err))
  }, [room_id, user_id])

  useEffect(() => {
    const roomSocket = io.connect(config.socketUrl)

    roomSocket.on('connect', () => setSocket(roomSocket))

    roomSocket.on('user-joined', ({ username, roomUsers, roomQueue }) => {
      console.log(`${username} has joined the chat`)
      setRoomUsers((r) => [...r, roomUsers])
      setQueue(roomQueue)
    })

    roomSocket.on('queue', ({ track, roomQueue }) => {
      console.log('track uri', track.trUri)
      console.log('room queue', roomQueue)
      setQueue(roomQueue)
      spotifyApi
        .addToQueue(accessTokenRef.current, track.trUri)
        .catch((err) => console.log(err))
    })

    roomSocket.on('request', (sender) => {
      spotifyApi
        .getPlaybackState(accessTokenRef.current)
        .then((data) => roomSocket.emit('sync', { data, sender }))
        .catch((err) => console.log(err))
    })

    roomSocket.on('sync', (data) => {
      console.log('sync data:', data)
      spotifyApi
        .play(accessTokenRef.current, {
          uris: [data.item.uri],
          positionMs: data.progress_ms
        })
        .catch((err) => console.log(err))
    })

    return () => roomSocket.disconnect()
  }, [])

  useEffect(() => {
    if (socket) {
      socket.emit('join-room', {
        roomId: room_id,
        username: display_name,
        accessToken
      })
    }
  }, [room_id, socket, accessToken, display_name])

  useEffect(() => {
    if (Object.hasOwn(localUser, 'user_id')) {
      getUserPlaylists()
    }
  }, [localUser, getUserPlaylists])

  const sendInvite = () => {
    if (email === '') {
      alert('Please enter an email address!')
    } else {
      axios
        .post('/api/invite', { email, roomUrl })
        .then(() => {
          window.alert('Message Sent!')
          setEmail('')
        })
        .catch((err) => console.log(err))
    }
  }

  const handleSync = () => {
    socket.emit('request', {
      receiver: roomUsers[0][0].socketId,
      sender: socket.id
    })
    console.log('receiver', roomUsers[0][0].socketId, 'sender:', socket.id)
  }

  console.log('init uri', initialTrUri)
  console.log('local queue', queue)
  return (
    <div className='room-container'>
      {accessToken ? (
        <>
          <Header />
          <section className='room-title'>
            <section className='room-invite'>
              <input
                placeholder='Invite a Friend'
                value={email}
                type='text'
                onChange={(e) => setEmail(e.target.value)}
              />
              <button onClick={() => sendInvite()}>Send Invite</button>
            </section>
            <h1>{roomInfo.room_name}</h1>
            {isRoomAdmin ? (
              <button onClick={handleDeleteRoom}>Delete Room</button>
            ) : null}
          </section>
          <section className='room-main'>
            <section className='room-column outer'>
              <button onClick={() => setShowPlaylists(!showPlaylists)}>
                Show Playlists
              </button>
              {showPlaylists ? (
                <div className='room-item-list'>
                  {userPlaylists.items.map((playlist) => (
                    <Playlist
                      key={playlist.id}
                      id={playlist.id}
                      name={playlist.name}
                      image={playlist.images?.[0]}
                      trackCount={playlist.tracks.total}
                      accessToken={accessToken}
                      addTrack={handleAddTrack}
                    />
                  ))}
                </div>
              ) : null}
            </section>
            <section className='room-column inner'>
              <section className='room-player'>
                <button onClick={handleSync}>Sync Audio</button>
                <Player
                  queue={queue}
                  initialTrUri={initialTrUri}
                  socket={socket}
                />
              </section>
              <Chat username={display_name} userId={user_id} socket={socket} />
            </section>
            <section className='room-column outer'>
              <h3>QUEUE</h3>
              <section className='room-item-list'>
                {queue[0]
                  ? queue.map((tracks) => (
                      <div key={tracks.trId} className='temp_name'>
                        <img src={tracks.trImg} alt={tracks.trName} height='40' />
                        <section className='room-track-titles'>
                          <h5>{tracks.trName}</h5>
                          <h6>{tracks.artist}</h6>
                        </section>
                        <section className='added-by'>
                          <h6>Added by:</h6>
                          <h6>{tracks.username}</h6>
                        </section>
                      </div>
                    ))
                  : null}
              </section>
            </section>
          </section>
        </>
      ) : null}
    </div>
  )
}

const mapStateToProps = (reduxState) => {
  return {
    user: reduxState.userReducer.user,
    accessToken: reduxState.userReducer.accessToken,
    localUser: reduxState.userReducer.localUser
  }
}

export default connect(mapStateToProps)(Room)
