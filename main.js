document.addEventListener('DOMContentLoaded', () => {
    lucide.createIcons();

    const searchInput = document.getElementById('search-input');
    const searchIcon = document.querySelector('.search-container i[data-lucide=\"search\"]');

    const artistImageEl = document.getElementById('artist-image');
    const artistNameEl = document.getElementById('artist-name');
    const artistBioEl = document.getElementById('artist-bio');
    const trackListEl = document.getElementById('track-list');
    const albumCoverEl = document.getElementById('album-cover');
    const albumTitleEl = document.getElementById('album-title');
    const albumYearEl = document.getElementById('album-year');

    const playerAlbumArtEl = document.getElementById('player-album-art');
    const playerSongTitleEl = document.getElementById('player-song-title');
    const playerArtistNameEl = document.getElementById('player-artist-name');
    const playPauseBtn = document.getElementById('play-pause-btn');
    const audioPlayer = document.getElementById('audio-player');
    const playIcon = document.getElementById('play-icon');
    const pauseIcon = document.getElementById('pause-icon');
    const canvas = document.getElementById('audio-visualizer');
    const canvasCtx = canvas.getContext('2d');

    const PROXY_URL = 'https://api.allorigins.win/raw?url=';

    let currentTracks = [];
    let currentTrack = null;
    let isPlaying = false;

    let audioContext, analyser, sourceNode, bufferLength, dataArray, animationFrameId;

    pauseIcon.classList.add('inactive');

    const setupCanvas = () => {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    };
    setupCanvas();
    window.addEventListener('resize', setupCanvas);

    const search = async () => {
        const query = searchInput.value.trim();
        if (!query) return;

        setLoadingState(true);

        try {
            const searchUrl = `https://api.deezer.com/search?q=${encodeURIComponent(query)}`;
            const response = await fetch(`${PROXY_URL}${encodeURIComponent(searchUrl)}`);
            if (!response.ok) throw new Error(`API Search Error: ${response.statusText}`);
            const searchData = await response.json();

            if (!searchData.data || searchData.data.length === 0) {
                displayError("No results found.");
                return;
            }

            const firstTrack = searchData.data[0];
            const artist = firstTrack.artist;
            const album = firstTrack.album;

            const tracklistUrl = artist.tracklist.replace('limit=50', 'limit=10');
            const tracklistResponse = await fetch(`${PROXY_URL}${encodeURIComponent(tracklistUrl)}`);
            if (!tracklistResponse.ok) throw new Error(`API Tracklist Error: ${tracklistResponse.statusText}`);
            const tracklistData = await tracklistResponse.json();

            currentTracks = tracklistData.data || [firstTrack];

            updateArtistInfo(artist);
            updateAlbumInfo(album, firstTrack);
            updateTrackList(currentTracks, artist.name);
            
            if (currentTracks.length > 0) {
                setCurrentTrack(currentTracks[0]);
            }
        } catch (error) {
            console.error("Error during Deezer API call:", error);
            displayError("Could not fetch data from API.");
        }
    };

    const setLoadingState = (isLoading) => {
        if (isLoading) {
            artistImageEl.innerHTML = `<div class=\"w-full h-full flex items-center justify-center bg-brand-dark-accent\"><span class=\"font-mono text-sm text-brand-light/40 animate-pulse\">LOADING...</span></div>`;
            artistNameEl.innerHTML = `<span class=\"text-brand-light/40 animate-pulse\">Loading...</span>`;
            artistBioEl.innerHTML = `<span class=\"text-brand-light/40 animate-pulse\">Fetching data...</span>`;
            trackListEl.innerHTML = `<div class=\"track-item flex items-center justify-between p-2\"><div class=\"flex items-center gap-4\"><span class=\"font-mono text-brand-light/50\\\">--</span><span class=\"font-sans font-medium animate-pulse\">Loading tracks...</span></div><span class=\"font-mono text-sm text-brand-light/50\\\">--:--</span></div>`;
            albumCoverEl.innerHTML = `<div class=\"w-full h-full flex items-center justify-center bg-brand-dark-accent\"><span class=\"font-mono text-lg text-brand-light/40 animate-pulse\\\">LOADING...</span></div>`;
            albumTitleEl.innerHTML = `<span class=\"text-brand-light/40 animate-pulse\\\">Loading...</span>`;
            albumYearEl.innerHTML = `<span class=\"text-brand-light/40 animate-pulse\\\">...</span>`;
        }
    };

    const displayError = (message) => {
        artistImageEl.innerHTML = `<div class=\"w-full h-full flex items-center justify-center bg-brand-dark-accent\"><span class=\"font-mono text-sm text-red-500\\\">ERROR</span></div>`;
        artistNameEl.innerHTML = `<span class=\"text-red-500 font-bold\">${message}</span>`;
        artistBioEl.innerHTML = ``;
        trackListEl.innerHTML = ``;
        albumCoverEl.innerHTML = `<div class=\"w-full h-full flex items-center justify-center bg-brand-dark-accent\"><span class=\"font-mono text-lg text-red-500\\\">ERROR</span></div>`;
        albumTitleEl.innerHTML = ``;
        albumYearEl.innerHTML = ``;
    };

    const updateArtistInfo = (artist) => {
        artistImageEl.innerHTML = `<img src=\"${artist.picture_xl}\" alt=\"${artist.name}\" class=\"w-full h-full object-cover\">`;
        artistNameEl.textContent = artist.name;
        artistBioEl.innerHTML = `<p class=\"text-brand-light/70\">Artist biography is not available via this API. Displaying artist information based on top search result.</p>`;
    };

    const updateAlbumInfo = (album, track) => {
        albumCoverEl.innerHTML = `<img src=\"${album.cover_xl}\" alt=\"${album.title}\" class=\"w-full h-full object-cover\">`;
        albumTitleEl.textContent = album.title;
        const releaseYear = track.release_date ? new Date(track.release_date).getFullYear() : 'N/A';
        albumYearEl.textContent = `Release: ${releaseYear}`;
    };

    const updateTrackList = (tracks, artistName) => {
        trackListEl.innerHTML = '';
        if (!tracks || tracks.length === 0) {
            trackListEl.innerHTML = `<p class=\"p-2 text-brand-light/70\">No top tracks found.</p>`;
            return;
        }
        
        tracks.forEach((track, index) => {
            const duration = track.duration;
            const minutes = Math.floor(duration / 60);
            const seconds = (duration % 60).toString().padStart(2, '0');
            const trackElement = document.createElement('div');
            trackElement.className = 'track-item hidden-on-load flex items-center justify-between p-2 cursor-pointer transition-all duration-200 hover:bg-brand-accent/10';
            trackElement.setAttribute('data-track-id', track.id);
            
            if (index % 2 !== 0) {
                trackElement.classList.add('bg-brand-dark-accent');
            }
            
            trackElement.innerHTML = `
                <div class=\"flex items-center gap-4 overflow-hidden\">
                    <span class=\"font-mono text-brand-light/50 w-6 text-right flex-shrink-0\">${(index + 1).toString().padStart(2, '0')}</span>
                    <div class=\"flex items-center gap-3 overflow-hidden\">
                        <i data-lucide=\"play\" class=\"w-4 h-4 text-brand-accent opacity-0 group-hover:opacity-100 transition-opacity\"></i>
                        <span class=\"font-sans font-medium truncate\" title=\"${track.title}\">${track.title_short}</span>
                    </div>
                </div>
                <span class=\"font-mono text-sm text-brand-light/50\">${minutes}:${seconds}</span>
            `;

            trackElement.addEventListener('click', () => {
                if (currentTrack && currentTrack.id === track.id && isPlaying) {
                    pauseAudio();
                } else {
                    setCurrentTrack(track);
                    if (track.preview && track.preview !== '') {
                        playTrack(track);
                    }
                }
            });

            trackListEl.appendChild(trackElement);

            setTimeout(() => {
                trackElement.classList.remove('hidden-on-load');
            }, index * 75);
        });
        
        lucide.createIcons();
    };

    const setCurrentTrack = (track) => {
        currentTrack = track;
        updatePlayerUI(track);
        
        document.querySelectorAll('.track-item').forEach(item => {
            item.classList.remove('bg-brand-accent/20');
        });
        
        const currentTrackElement = document.querySelector(`[data-track-id=\"${track.id}\"]`);
        if (currentTrackElement) {
            currentTrackElement.classList.add('bg-brand-accent/20');
        }
    };

    const updatePlayerUI = (track) => {
        const artistName = track.artist ? track.artist.name : 'Unknown Artist';
        const elementsToFade = [playerAlbumArtEl, playerSongTitleEl, playerArtistNameEl];

        elementsToFade.forEach(el => el.classList.add('component-fade'));

        setTimeout(() => {
            if (track.album && track.album.cover_medium) {
                playerAlbumArtEl.innerHTML = `<img src=\"${track.album.cover_medium}\" alt=\"${track.album.title}\" class=\"w-full h-full object-cover\">`;
            } else {
                playerAlbumArtEl.innerHTML = `<span class=\"font-mono text-xs text-brand-light/40\">ART</span>`;
            }
            
            playerSongTitleEl.textContent = track.title_short || track.title || 'Unknown Track';
            playerArtistNameEl.textContent = artistName;

            elementsToFade.forEach(el => el.classList.remove('component-fade'));
        }, 200);
    };

    const playTrack = async (track) => {
        if (!track.preview || track.preview === '') {
            console.warn('No preview available for this track');
            return;
        }

        try {
            if (audioPlayer.src !== track.preview) {
                audioPlayer.src = track.preview;
                audioPlayer.load();
            }

            if (isPlaying && !audioPlayer.paused) {
                pauseAudio();
            } else {
                await audioPlayer.play();
                isPlaying = true;
                updatePlayButton(true);
            }
        } catch (error) {
            console.error('Error playing audio:', error);
        }
    };

    const pauseAudio = () => {
        audioPlayer.pause();
        isPlaying = false;
        updatePlayButton(false);
    };

    const updatePlayButton = (playing) => {
        if (playing) {
            playIcon.classList.add('inactive');
            pauseIcon.classList.remove('inactive');
        } else {
            playIcon.classList.remove('inactive');
            pauseIcon.classList.add('inactive');
        }
    };
    
    const initAudioApi = () => {
        if (audioContext) return;
        try {
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
            sourceNode = audioContext.createMediaElementSource(audioPlayer);
            analyser = audioContext.createAnalyser();
            analyser.fftSize = 256;
            sourceNode.connect(analyser);
            analyser.connect(audioContext.destination);
            bufferLength = analyser.frequencyBinCount;
            dataArray = new Uint8Array(bufferLength);
        } catch (e) {
            console.error('Web Audio API is not supported in this browser', e);
        }
    };

    const visualize = () => {
        if (!analyser) return;

        animationFrameId = requestAnimationFrame(visualize);
        analyser.getByteFrequencyData(dataArray);
        canvasCtx.clearRect(0, 0, canvas.width, canvas.height);

        const barWidth = (canvas.width / bufferLength) * 1.5;
        let barHeight;
        let x = 0;

        for (let i = 0; i < bufferLength; i++) {
            barHeight = dataArray[i] * (canvas.height / 255) * 0.7;

            const gradient = canvasCtx.createLinearGradient(0, canvas.height, 0, canvas.height - barHeight);
            gradient.addColorStop(0, '#39FF14');
            gradient.addColorStop(1, 'rgba(57, 255, 20, 0.1)');

            canvasCtx.fillStyle = gradient;
            canvasCtx.fillRect(x, canvas.height - barHeight, barWidth, barHeight);

            x += barWidth + 1;
        }
    };

    playPauseBtn.addEventListener('click', () => {
        if (!currentTrack || !currentTrack.preview) return;
        
        playPauseBtn.disabled = true;

        if (isPlaying && !audioPlayer.paused) {
            pauseAudio();
        } else {
            playTrack(currentTrack);
        }
        
        setTimeout(() => {
            playPauseBtn.disabled = false;
        }, 300);
    });

    audioPlayer.addEventListener('ended', () => {
        isPlaying = false;
        updatePlayButton(false);
        if (animationFrameId) {
            cancelAnimationFrame(animationFrameId);
            canvasCtx.clearRect(0, 0, canvas.width, canvas.height);
        }
    });

    audioPlayer.addEventListener('pause', () => {
        isPlaying = false;
        updatePlayButton(false);
        if (animationFrameId) {
            cancelAnimationFrame(animationFrameId);
            canvasCtx.clearRect(0, 0, canvas.width, canvas.height);
        }
    });

    audioPlayer.addEventListener('play', () => {
        initAudioApi();
        if (audioContext && audioContext.state === 'suspended') {
            audioContext.resume();
        }
        isPlaying = true;
        updatePlayButton(true);
        visualize();
    });

    searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            search();
        }
    });

    if (searchIcon) {
        searchIcon.addEventListener('click', search);
    }
});
