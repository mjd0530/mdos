import { useState } from 'react';
import type { Album } from '../../../music/types';
import { useWindowFrame } from '../../../os/windows/frame';
import { launch } from '../../launch';
import { ScrollArea } from '../../../ui/ScrollArea';
import { Glyph } from '../Glyph';
import { currentTrack, usePlayer, type Skin } from '../playerStore';
import { formatTime } from '../queue';
import { Spectrum } from '../Spectrum';
import styles from './Deck.module.css';

type Panel = 'playlist' | 'lyrics' | 'albums';

const PANELS = ['playlist', 'lyrics', 'albums'] as const;
const PANEL_LABEL = {
  playlist: 'Playlist',
  lyrics: 'Lyrics',
  albums: 'Albums',
};

const songCount = (album: Album) =>
  `${album.tracks.length} ${album.tracks.length === 1 ? 'song' : 'songs'}`;

const totalTime = (album: Album) =>
  formatTime(album.tracks.reduce((sum, t) => sum + t.duration, 0));

/** Focus an element once React has drawn the panel it lives in. */
const focusSoon = (selector: string, preventScroll = false) =>
  requestAnimationFrame(() =>
    document.querySelector<HTMLElement>(selector)?.focus({ preventScroll }),
  );

const REPEAT_LABEL = {
  off: 'Repeat: off',
  all: 'Repeat: all',
  one: 'Repeat: one',
};

/** The late-90s desktop player skin (D-034). */
export function Deck({
  albums,
  active,
  onSkin,
  browsing,
  onBrowse,
}: {
  albums: Album[];
  active: boolean;
  onSkin: (skin: Skin) => void;
  /** Which album the playlist shows (kept by PlayerApp so Space plays it too). */
  browsing: string | null;
  onBrowse: (albumId: string) => void;
}) {
  const s = usePlayer();
  const frame = useWindowFrame();
  const track = currentTrack(s);
  // The playlist shows the album being browsed: picking one never interrupts the song
  // that's playing. Before anything plays it shows the first album.
  const album = albums.find((a) => a.id === browsing) ?? s.album ?? albums[0];
  const [panel, setPanel] = useState<Panel>('playlist');
  // The Albums tab shows the list, or one album's details when this is set.
  const [info, setInfo] = useState<string | null>(null);
  const infoAlbum = albums.find((a) => a.id === info);
  const playingIndex = s.order[s.pos];
  const duration = s.duration || track?.duration || 0;
  const marquee = track
    ? `${(playingIndex ?? 0) + 1}. ${track.title} · ${s.album?.artist} · ${s.album?.title}`
    : album
      ? `${album.artist} · ${album.title}`
      : 'No music yet';

  /** Albums → an album's songs, with focus on its first song. */
  const showSongs = (id: string) => {
    onBrowse(id);
    setInfo(null);
    setPanel('playlist');
    focusSoon('#deck-panel [data-songs] button');
  };

  /** Back to the album list, with focus on the album that was being looked at. */
  const showAlbums = (id: string | undefined) => {
    setInfo(null);
    setPanel('albums');
    if (id) focusSoon(`#deck-panel [data-album="${id}"]`);
  };

  const play = () => {
    if (s.album) s.toggle();
    else if (album) s.playAlbum(album, 0);
  };

  return (
    <div className={styles.deck} data-active={active || undefined}>
      {/* The player's own title strip (D-035): drag it to move, ← → ↑ ↓ when focused. */}
      <div className={styles.bar} {...frame?.grip}>
        <span
          className={styles.grip}
          role="button"
          aria-roledescription="drag handle"
          aria-label={`Move ${frame?.title ?? 'Music'}`}
          aria-describedby={frame?.hintId}
          tabIndex={frame && !frame.phone ? 0 : -1}
          onKeyDown={frame?.onGripKeyDown}
        >
          {frame?.title ?? 'Music'}
        </span>
        <button
          type="button"
          className={styles.barButton}
          onClick={() => onSkin('pocket')}
          aria-label="Switch to Pocket"
          title="Switch to Pocket"
        >
          <Glyph name="pocket" scale={1} />
        </button>
        {frame && (
          <button
            type="button"
            className={styles.barButton}
            onClick={frame.close}
            aria-label={`Close ${frame.title}`}
            title="Close"
          >
            <Glyph name="close" scale={1} />
          </button>
        )}
      </div>
      <div className={styles.display}>
        <div className={styles.time} aria-hidden="true">
          <span className={styles.state}>
            <Glyph name={s.playing ? 'play' : 'pause'} scale={1} />
          </span>
          {formatTime(s.time)}
        </div>
        <div className={styles.marquee}>
          <span
            className={styles.marqueeText}
            data-scroll={marquee.length > 28 || undefined}
          >
            {marquee}
          </span>
        </div>
        <Spectrum className={styles.spectrum} />
        <div className={styles.flags} aria-hidden="true">
          <span data-on={s.shuffle || undefined}>SHUF</span>
          <span data-on={s.repeat !== 'off' || undefined}>
            {s.repeat === 'one' ? 'REP 1' : 'REP'}
          </span>
        </div>
      </div>

      {s.error && (
        // Screen readers already hear it through announce() in the store.
        <p className={styles.error}>{s.error}</p>
      )}

      <label className={styles.seek}>
        <span className="visually-hidden">Position</span>
        <input
          type="range"
          min={0}
          max={Math.max(1, Math.round(duration))}
          step={1}
          value={Math.round(s.time)}
          disabled={!track}
          aria-valuetext={`${formatTime(s.time)} of ${formatTime(duration)}`}
          onChange={(e) => s.seek(Number(e.currentTarget.value))}
        />
      </label>

      <div className={styles.controls}>
        <div className={styles.transport}>
          <button
            type="button"
            onClick={s.prev}
            disabled={!track}
            aria-label="Previous"
          >
            <Glyph name="prev" />
          </button>
          <button
            type="button"
            onClick={play}
            disabled={!album}
            aria-label={s.playing ? 'Pause' : 'Play'}
          >
            <Glyph name={s.playing ? 'pause' : 'play'} />
          </button>
          <button
            type="button"
            onClick={s.next}
            disabled={!track}
            aria-label="Next"
          >
            <Glyph name="next" />
          </button>
          <button
            type="button"
            onClick={s.toggleShuffle}
            aria-pressed={s.shuffle}
            aria-label="Shuffle"
          >
            <Glyph name="shuffle" />
          </button>
          <button
            type="button"
            onClick={s.cycleRepeat}
            aria-label={REPEAT_LABEL[s.repeat]}
            data-on={s.repeat !== 'off' || undefined}
          >
            <Glyph name="repeat" />
            {s.repeat === 'one' && <span className={styles.one}>1</span>}
          </button>
        </div>
        <label className={styles.volume}>
          <span>Vol</span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={Math.round(s.volume * 100)}
            aria-label="Volume"
            aria-valuetext={`${Math.round(s.volume * 100)}%`}
            onChange={(e) => s.setVolume(Number(e.currentTarget.value) / 100)}
          />
        </label>
      </div>

      <div className={styles.tabs} role="tablist" aria-label="Show">
        {PANELS.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`deck-tab-${id}`}
            aria-selected={panel === id}
            aria-controls="deck-panel"
            tabIndex={panel === id ? 0 : -1}
            onClick={() => {
              setPanel(id);
              setInfo(null);
            }}
            onKeyDown={(e) => {
              const at = PANELS.indexOf(id);
              const to =
                e.key === 'ArrowRight'
                  ? PANELS[(at + 1) % PANELS.length]
                  : e.key === 'ArrowLeft'
                    ? PANELS[(at + PANELS.length - 1) % PANELS.length]
                    : undefined;
              if (!to) return;
              e.preventDefault();
              e.stopPropagation();
              setPanel(to);
              setInfo(null);
              document.getElementById(`deck-tab-${to}`)?.focus();
            }}
          >
            {PANEL_LABEL[id]}
          </button>
        ))}
      </div>

      <div
        id="deck-panel"
        role="tabpanel"
        aria-labelledby={`deck-tab-${panel}`}
        className={styles.panel}
      >
        <ScrollArea active={active}>
          {panel === 'playlist' && album && (
            <div className={styles.playlist}>
              <div className={styles.head}>
                <button
                  type="button"
                  className={styles.back}
                  onClick={() => showAlbums(album.id)}
                >
                  <span aria-hidden="true">‹ </span>Albums
                </button>
                <h3>{album.title}</h3>
              </div>
              <ol
                className={styles.tracks}
                aria-label={`${album.title} songs`}
                data-songs
              >
                {album.tracks.map((t, i) => {
                  const current =
                    s.album?.id === album.id && playingIndex === i;
                  return (
                    <li key={t.id}>
                      <button
                        type="button"
                        aria-current={current || undefined}
                        onClick={() => s.playAlbum(album, i)}
                      >
                        <span className={styles.n}>{i + 1}.</span>
                        <span className={styles.title}>{t.title}</span>
                        <span className={styles.len}>
                          {formatTime(t.duration)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
          {panel === 'lyrics' && (
            <div className={styles.lyrics}>
              {track ? (
                <>
                  <h3>{track.title}</h3>
                  {track.lyrics ? (
                    <p>{track.lyrics}</p>
                  ) : (
                    <p>No lyrics for this song.</p>
                  )}
                </>
              ) : (
                <p>Play a song to see its lyrics.</p>
              )}
            </div>
          )}
          {panel === 'albums' && !infoAlbum && (
            <ul className={styles.albums} aria-label="Albums">
              {albums.map((a) => {
                const playing = s.album?.id === a.id;
                const meta = [a.year, songCount(a)].filter(Boolean).join(' · ');
                return (
                  <li key={a.id}>
                    <button
                      type="button"
                      className={styles.pick}
                      data-album={a.id}
                      aria-current={a.id === album?.id || undefined}
                      onClick={() => showSongs(a.id)}
                    >
                      <img src={a.coverThumb} alt="" width={40} height={40} />
                      <span className={styles.albumText}>
                        <span className={styles.albumTitle}>
                          {a.title}
                          {playing && (
                            <span className={styles.playing}> · Playing</span>
                          )}
                        </span>
                        <span className={styles.meta}>{meta}</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      className={styles.infoButton}
                      aria-label={`About ${a.title}`}
                      title="Album info"
                      onClick={() => {
                        setInfo(a.id);
                        focusSoon('#deck-panel [data-info] h3', true);
                      }}
                    >
                      i
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {panel === 'albums' && infoAlbum && (
            <div className={styles.album} data-info>
              <div className={styles.head}>
                <button
                  type="button"
                  className={styles.back}
                  onClick={() => showAlbums(infoAlbum.id)}
                >
                  <span aria-hidden="true">‹ </span>Albums
                </button>
              </div>
              <div className={styles.about}>
                <button
                  type="button"
                  className={styles.cover}
                  onClick={() =>
                    launch('viewer', {
                      items: [
                        {
                          src: infoAlbum.cover,
                          alt: infoAlbum.coverAlt,
                          title: infoAlbum.title,
                        },
                      ],
                      index: 0,
                      set: `album:${infoAlbum.id}`,
                    })
                  }
                >
                  <span className="visually-hidden">View larger: </span>
                  <img
                    src={infoAlbum.cover}
                    alt={infoAlbum.coverAlt}
                    width={96}
                    height={96}
                  />
                </button>
                <div>
                  <h3 tabIndex={-1}>{infoAlbum.title}</h3>
                  <p>
                    {[infoAlbum.artist, infoAlbum.year]
                      .filter(Boolean)
                      .join(', ')}
                  </p>
                  <p>
                    {songCount(infoAlbum)}, {totalTime(infoAlbum)}
                  </p>
                  {infoAlbum.credits && (
                    <p className={styles.credits}>{infoAlbum.credits}</p>
                  )}
                  <button
                    type="button"
                    className={styles.songsButton}
                    onClick={() => showSongs(infoAlbum.id)}
                  >
                    Show songs
                  </button>
                </div>
              </div>
            </div>
          )}
        </ScrollArea>
      </div>
    </div>
  );
}
