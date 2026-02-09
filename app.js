const STORAGE_KEY = "nightstride_state_v1";
const MAX_PHOTOS = 40;

const DRINK_OPTIONS = [
  { value: "Beer", label: "Beer" },
  { value: "Wine", label: "Wine" },
  { value: "Cocktail", label: "Cocktail" },
  { value: "Shot", label: "Shot" },
  { value: "Hard Seltzer", label: "Hard Seltzer" },
  { value: "Cider", label: "Cider" },
  { value: "Whiskey", label: "Whiskey" },
  { value: "Vodka", label: "Vodka" },
  { value: "Rum", label: "Rum" },
  { value: "Tequila", label: "Tequila" },
  { value: "Champagne", label: "Champagne" }
];

const STARTER_GROUPS = [
  {
    id: "grp-weekend-crew",
    name: "Weekend Crew",
    description: "Friday and Saturday plans."
  },
  {
    id: "grp-happy-hour",
    name: "Happy Hour Squad",
    description: "After-work social nights."
  }
];

const refs = {
  statsGrid: document.querySelector("#statsGrid"),
  drinkForm: document.querySelector("#drinkForm"),
  drinkType: document.querySelector("#drinkType"),
  drinkCount: document.querySelector("#drinkCount"),
  drinkNotes: document.querySelector("#drinkNotes"),
  drinkGroupSelect: document.querySelector("#drinkGroupSelect"),
  photoForm: document.querySelector("#photoForm"),
  photoInput: document.querySelector("#photoInput"),
  photoCaption: document.querySelector("#photoCaption"),
  photoGroupSelect: document.querySelector("#photoGroupSelect"),
  groupForm: document.querySelector("#groupForm"),
  groupName: document.querySelector("#groupName"),
  groupDescription: document.querySelector("#groupDescription"),
  groupsList: document.querySelector("#groupsList"),
  memoryStrip: document.querySelector("#memoryStrip"),
  activityFeed: document.querySelector("#activityFeed"),
  feedCardTemplate: document.querySelector("#feedCardTemplate")
};

let state = loadState();

init();

function init() {
  seedStarterGroups();
  renderDrinkOptions();
  bindEvents();
  renderApp();
}

function bindEvents() {
  refs.drinkForm.addEventListener("submit", onDrinkSubmit);
  refs.photoForm.addEventListener("submit", onPhotoSubmit);
  refs.groupForm.addEventListener("submit", onGroupSubmit);
  refs.groupsList.addEventListener("click", onGroupAction);
}

function onDrinkSubmit(event) {
  event.preventDefault();

  const beverage = refs.drinkType.value;
  const count = Number.parseInt(refs.drinkCount.value, 10);
  const notes = refs.drinkNotes.value.trim();
  const groupId = refs.drinkGroupSelect.value || null;

  if (!beverage || Number.isNaN(count) || count < 1 || count > 30) {
    return;
  }

  state.drinks.push({
    id: uid("drink"),
    beverage,
    count,
    notes,
    groupId,
    createdAt: new Date().toISOString()
  });

  persistAndRender();
  refs.drinkForm.reset();
  refs.drinkCount.value = "1";
  refs.drinkGroupSelect.value = state.activeGroupId || "";
}

async function onPhotoSubmit(event) {
  event.preventDefault();

  const file = refs.photoInput.files?.[0];
  if (!file || !file.type.startsWith("image/")) {
    return;
  }

  // Keep local storage usage reasonable for an in-browser MVP.
  if (file.size > 4 * 1024 * 1024) {
    window.alert("Please upload an image under 4MB.");
    return;
  }

  const caption = refs.photoCaption.value.trim();
  const groupId = refs.photoGroupSelect.value || null;
  const imageDataUrl = await readFileAsDataUrl(file);

  state.photos.push({
    id: uid("photo"),
    imageDataUrl,
    caption,
    groupId,
    createdAt: new Date().toISOString()
  });

  if (state.photos.length > MAX_PHOTOS) {
    state.photos = state.photos.slice(state.photos.length - MAX_PHOTOS);
  }

  persistAndRender();
  refs.photoForm.reset();
  refs.photoGroupSelect.value = state.activeGroupId || "";
}

function onGroupSubmit(event) {
  event.preventDefault();

  const name = refs.groupName.value.trim();
  const description = refs.groupDescription.value.trim();

  if (!name) {
    return;
  }

  const duplicate = state.groups.some(
    (group) => group.name.toLowerCase() === name.toLowerCase()
  );
  if (duplicate) {
    window.alert("A group with this name already exists.");
    return;
  }

  const group = {
    id: uid("group"),
    name,
    description: description || "Shared social drink activities.",
    createdAt: new Date().toISOString()
  };

  state.groups.push(group);
  state.activeGroupId = group.id;

  persistAndRender();
  refs.groupForm.reset();
}

function onGroupAction(event) {
  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return;
  }

  const groupId = target.getAttribute("data-set-active");
  if (!groupId) {
    return;
  }

  state.activeGroupId = groupId;
  persistAndRender();
}

function renderApp() {
  renderGroupSelects();
  renderStats();
  renderGroups();
  renderMemories();
  renderFeed();
}

function renderDrinkOptions() {
  refs.drinkType.innerHTML = "";

  DRINK_OPTIONS.forEach((option) => {
    const element = document.createElement("option");
    element.value = option.value;
    element.textContent = option.label;
    refs.drinkType.appendChild(element);
  });
}

function renderGroupSelects() {
  const optionMarkup = [
    `<option value="">Personal only</option>`,
    ...state.groups.map(
      (group) => `<option value="${group.id}">${escapeHtml(group.name)}</option>`
    )
  ].join("");

  refs.drinkGroupSelect.innerHTML = optionMarkup;
  refs.photoGroupSelect.innerHTML = optionMarkup;

  const defaultGroupId = state.activeGroupId || "";
  refs.drinkGroupSelect.value = defaultGroupId;
  refs.photoGroupSelect.value = defaultGroupId;
}

function renderStats() {
  const totalDrinks = state.drinks.reduce(
    (runningTotal, entry) => runningTotal + entry.count,
    0
  );
  const tonightDrinks = state.drinks
    .filter((entry) => isSameDay(entry.createdAt, new Date().toISOString()))
    .reduce((runningTotal, entry) => runningTotal + entry.count, 0);
  const topDrink = getTopDrink();
  const memories = state.photos.length;
  const groups = state.groups.length;

  const stats = [
    { label: "Tonight", value: `${tonightDrinks} drinks` },
    { label: "All time", value: `${totalDrinks} drinks` },
    { label: "Top beverage", value: topDrink || "N/A" },
    { label: "Memories", value: `${memories} photos` },
    { label: "Groups", value: `${groups} groups` }
  ];

  refs.statsGrid.innerHTML = stats
    .map(
      (stat) => `
      <article class="stat">
        <p class="stat-label">${escapeHtml(stat.label)}</p>
        <p class="stat-value">${escapeHtml(stat.value)}</p>
      </article>
    `
    )
    .join("");
}

function renderGroups() {
  if (state.groups.length === 0) {
    refs.groupsList.innerHTML = `<p class="memory-empty">No groups yet.</p>`;
    return;
  }

  refs.groupsList.innerHTML = state.groups
    .map((group) => {
      const activityCount = getGroupActivityCount(group.id);
      const isActive = state.activeGroupId === group.id;

      return `
        <article class="group-item">
          <div>
            <strong>${escapeHtml(group.name)}</strong>
            <p>${escapeHtml(group.description || "No description.")}</p>
            <p>${activityCount} shared updates</p>
          </div>
          <div class="group-actions">
            <button
              class="mini-btn ${isActive ? "active" : ""}"
              data-set-active="${group.id}"
              type="button"
            >
              ${isActive ? "Active" : "Set Active"}
            </button>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderMemories() {
  const memories = [...state.photos]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 6);

  if (memories.length === 0) {
    refs.memoryStrip.innerHTML =
      `<p class="memory-empty">No photos yet. Add your first memory above.</p>`;
    return;
  }

  refs.memoryStrip.innerHTML = memories
    .map(
      (memory) => `
      <figure class="memory-tile">
        <img src="${memory.imageDataUrl}" alt="${escapeHtml(
          memory.caption || "Night memory"
        )}" />
      </figure>
    `
    )
    .join("");
}

function renderFeed() {
  const entries = getFeedEntries();
  refs.activityFeed.innerHTML = "";

  if (entries.length === 0) {
    refs.activityFeed.innerHTML =
      `<p class="feed-empty">Your feed is empty. Log a drink or upload a photo to begin.</p>`;
    return;
  }

  entries.forEach((entry) => {
    const card = refs.feedCardTemplate.content.cloneNode(true);
    const title = card.querySelector(".feed-title");
    const meta = card.querySelector(".feed-meta");
    const badge = card.querySelector(".badge");
    const body = card.querySelector(".feed-body");
    const photo = card.querySelector(".feed-photo");

    title.textContent = entry.title;
    meta.textContent = `${formatRelativeTime(entry.createdAt)} • ${formatDateTime(
      entry.createdAt
    )}`;
    badge.textContent = entry.groupName ? `Group: ${entry.groupName}` : "Personal";
    body.textContent = entry.body;

    if (entry.photoUrl) {
      photo.src = entry.photoUrl;
      photo.alt = entry.photoAlt || "Memory photo";
    } else {
      photo.remove();
    }

    refs.activityFeed.appendChild(card);
  });
}

function getFeedEntries() {
  const drinkEntries = state.drinks.map((entry) => {
    const plural = entry.count > 1 ? "s" : "";
    const title = `${entry.count} ${entry.beverage} drink${plural}`;
    const body = entry.notes
      ? entry.notes
      : `Logged ${entry.count} ${entry.beverage.toLowerCase()} drink${plural}.`;
    const groupName = getGroupName(entry.groupId);

    return {
      id: entry.id,
      kind: "drink",
      title,
      body,
      groupName,
      photoUrl: null,
      createdAt: entry.createdAt
    };
  });

  const photoEntries = state.photos.map((entry) => {
    const groupName = getGroupName(entry.groupId);

    return {
      id: entry.id,
      kind: "photo",
      title: "Photo memory",
      body: entry.caption || "Saved a photo from tonight.",
      groupName,
      photoUrl: entry.imageDataUrl,
      photoAlt: entry.caption || "Night memory",
      createdAt: entry.createdAt
    };
  });

  return [...drinkEntries, ...photoEntries].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );
}

function getGroupActivityCount(groupId) {
  const drinkCount = state.drinks.filter((entry) => entry.groupId === groupId).length;
  const photoCount = state.photos.filter((entry) => entry.groupId === groupId).length;
  return drinkCount + photoCount;
}

function getTopDrink() {
  if (state.drinks.length === 0) {
    return "";
  }

  const score = {};
  state.drinks.forEach((entry) => {
    score[entry.beverage] = (score[entry.beverage] || 0) + entry.count;
  });

  return Object.entries(score).sort((a, b) => b[1] - a[1])[0][0];
}

function getGroupName(groupId) {
  if (!groupId) {
    return "";
  }
  const match = state.groups.find((group) => group.id === groupId);
  return match ? match.name : "";
}

function seedStarterGroups() {
  if (state.groups.length > 0) {
    return;
  }

  state.groups = [...STARTER_GROUPS];
  state.activeGroupId = STARTER_GROUPS[0].id;
  saveState(state);
}

function isSameDay(isoA, isoB) {
  const a = new Date(isoA);
  const b = new Date(isoB);
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function uid(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function formatRelativeTime(isoString) {
  const time = new Date(isoString).getTime();
  const now = Date.now();
  const diffInMinutes = Math.floor((now - time) / 60000);

  if (diffInMinutes < 1) {
    return "just now";
  }
  if (diffInMinutes < 60) {
    return `${diffInMinutes}m ago`;
  }

  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) {
    return `${diffInHours}h ago`;
  }

  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 7) {
    return `${diffInDays}d ago`;
  }

  return formatDateTime(isoString);
}

function formatDateTime(isoString) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(isoString));
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return getDefaultState();
    }
    const parsed = JSON.parse(raw);
    return {
      drinks: Array.isArray(parsed.drinks) ? parsed.drinks : [],
      photos: Array.isArray(parsed.photos) ? parsed.photos : [],
      groups: Array.isArray(parsed.groups) ? parsed.groups : [],
      activeGroupId:
        typeof parsed.activeGroupId === "string" ? parsed.activeGroupId : null
    };
  } catch (_error) {
    return getDefaultState();
  }
}

function getDefaultState() {
  return {
    drinks: [],
    photos: [],
    groups: [],
    activeGroupId: null
  };
}

function persistAndRender() {
  saveState(state);
  renderApp();
}

function saveState(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
