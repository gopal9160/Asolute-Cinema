const searchForm = document.querySelector('.search-form');
const searchInput = document.getElementById('search-input');
const searchStatus = document.getElementById('search-status');
const searchResults = document.getElementById('search-results');
let timer;
let activeSearch;

function escapeHtml(value) {
    const characters = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(value ?? '').replace(/[&<>"']/g, char => characters[char]);
}

function renderResults(movies) {
    searchResults.innerHTML = movies.map(movie => {
        const title = escapeHtml(movie.title);
        const poster = escapeHtml(movie.poster_url);
        const details = [
            movie.year,
            movie.rating > 0 && `${movie.rating}/10`,
            movie.votes > 0 && `${movie.votes.toLocaleString()} votes`,
            movie.language,
        ].filter(Boolean).map(escapeHtml).join(' · ');

        return `
            <article class="search-result">
                <div class="search-poster" aria-hidden="true">
                    <span>${escapeHtml(movie.title.slice(0, 1).toUpperCase())}</span>
                    ${poster ? `<img class="poster-image" src="${poster}" alt="" loading="lazy" onerror="this.hidden = true">` : ''}
                </div>
                <div class="search-info">
                    <h2>${title}</h2>
                    ${details ? `<p class="result-meta">${details}</p>` : ''}
                    ${movie.overview ? `<p class="result-overview">${escapeHtml(movie.overview)}</p>` : ''}
                    <form method="POST" action="${escapeHtml(searchForm.dataset.addUrl)}">
                        <input type="hidden" name="title" value="${title}">
                        <input type="hidden" name="year" value="${escapeHtml(movie.year)}">
                        <input type="hidden" name="poster_url" value="${poster}">
                        <input type="hidden" name="tmdb_id" value="${escapeHtml(movie.tmdb_id)}">
                        <button type="submit" class="btn btn-secondary" aria-label="Add ${title} to watchlist">Add to watchlist</button>
                    </form>
                </div>
            </article>`;
    }).join('');
}

async function search(query, controller) {
    const url = new URL(searchForm.dataset.apiUrl, window.location.href);
    url.searchParams.set('q', query);
    searchStatus.textContent = 'Searching…';

    try {
        const response = await fetch(url, { signal: controller.signal });
        if (controller.signal.aborted) return;
        if (response.redirected) {
            window.location.assign(response.url);
            return;
        }
        if (!response.ok) throw new Error('Search request failed');

        const data = await response.json();
        if (controller.signal.aborted) return;
        if (data.error) {
            searchStatus.textContent = data.error;
            return;
        }

        renderResults(data.results);
        const count = data.results.length;
        searchStatus.textContent = count
            ? `${count} ${count === 1 ? 'result' : 'results'}`
            : `No results for “${query}”`;
    } catch {
        if (!controller.signal.aborted) searchStatus.textContent = 'Search failed. Try again.';
    }
}

function queueSearch(delay) {
    clearTimeout(timer);
    activeSearch?.abort();
    searchResults.replaceChildren();
    const query = searchInput.value.trim();
    searchStatus.textContent = query.length === 1 ? 'Enter at least two characters' : '';
    if (query.length < 2) return;

    const controller = new AbortController();
    activeSearch = controller;
    timer = setTimeout(() => search(query, controller), delay);
}

searchInput.addEventListener('input', () => queueSearch(300));
searchForm.addEventListener('submit', event => {
    event.preventDefault();
    queueSearch(0);
});
