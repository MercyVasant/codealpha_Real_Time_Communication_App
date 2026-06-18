import VideoTile from './VideoTile';

const VideoGrid = ({ localStream, screenStream, localUser, peers, audioEnabled, videoEnabled, screenSharing }) => {
  const peerEntries = Object.entries(peers);
  const totalCount = 1 + peerEntries.length;

  const gridClass =
    totalCount === 1 ? 'peers-1' :
    totalCount === 2 ? 'peers-2' :
    totalCount <= 4 ? 'peers-4' : 'peers-many';

  return (
    <div className="video-grid-container">
      <div className={`video-grid ${gridClass}`}>
        {/* Local video tile */}
        <VideoTile
          stream={screenSharing ? screenStream : localStream}
          username={screenSharing ? `${localUser?.username || 'You'} (Screen)` : (localUser?.username || 'You')}
          isLocal
          audioEnabled={audioEnabled}
          videoEnabled={screenSharing ? true : videoEnabled}
          isScreenSharing={screenSharing}
          muted
        />

        {/* Remote peer tiles */}
        {peerEntries.map(([socketId, peer]) => (
          <VideoTile
            key={socketId}
            stream={peer.stream}
            username={peer.isScreenSharing ? `${peer.username || 'Peer'} (Screen)` : (peer.username || 'Peer')}
            audioEnabled={peer.audioEnabled !== false}
            videoEnabled={peer.isScreenSharing ? true : peer.videoEnabled !== false}
            isScreenSharing={peer.isScreenSharing}
          />
        ))}
      </div>
    </div>
  );
};

export default VideoGrid;
