const STORAGE_KEY = "nightstride_state_v1";
const MAX_PHOTOS = 40;
const MAX_COMMENTS = 250;
const REACTION_TYPES = ["cheers", "fire", "camera"];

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

const STARTER_FRIENDS = [
  { name: "Avery", baseScore: 22, meta: "Photo queen" },
  { name: "Jordan", baseScore: 19, meta: "Cocktail captain" },
  { name: "Riley", baseScore: 17, meta: "Group organizer" },
  { name: "Casey", baseScore: 14, meta: "Weekend regular" },
  { name: "Morgan", baseScore: 12, meta: "Happy hour hero" }
];

const refs = {
  profileForm: document.querySelector("#profileForm"),
  profileName: document.querySelector("#profileName"),
  profileBio: document.querySelector("#profileBio"),
  profileAvatar: document.querySelector("#profileAvatar"),
  profileDisplayName: document.querySelector("#profileDisplayName"),
  profileDisplayBio: document.querySelector("#profileDisplayBio"),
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
  leaderboardList: document.querySelector("#leaderboardList"),
  timelineList: document.querySelector("#timelineList"),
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
  refs.profileForm.addEventListener("submit", onProfileSubmit);
  refs.drinkForm.addEventListener("submit", onDrinkSubmit);
  refs.photoForm.addEventListener("submit", onPhotoSubmit);
  refs.groupForm.addEventListener("submit", onGroupSubmit);
  refs.groupsList.addEventListener("click", onGroupAction);
  refs.activityFeed.addEventListener("click", onFeedAction);
  refs.activityFeed.addEventListener("submit", onCommentSubmit);
}

function onProfileSubmit(event) {
  event.preventDefault();

  const name = refs.profileName.value.trim();
  const bio = refs.profileBio.value.trim();

  if (!name) {
    return;
  }

  state.profile.name = name;
  state.profile.bio = bio;
  persistAndRender();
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

  const button = target.closest("[data-set-active]");
  if (!button) {
    return;
  }

  const groupId = button.getAttribute("data-set-active");
  if (!groupId) {
    return;
  }

  state.activeGroupId = groupId;
  persistAndRender();
}

function onFeedAction(event) {
  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return;
  }

  const button = target.closest(".reaction-btn");
  if (!button) {
    return;
  }

  const card = button.closest(".feed-card");
  if (!card) {
    return;
  }

  const entryKey = card.getAttribute("data-entry-key");
  const reaction = button.getAttribute("data-reaction");
  if (!entryKey || !reaction || !REACTION_TYPES.includes(reaction)) {
    return;
  }

  toggleReaction(entryKey, reaction);
  persistAndRender();
}

function onCommentSubmit(event) {
  const target = event.target;
  if (!(target instanceof HTMLFormElement)) {
    return;
  }
  if (!target.classList.contains("comment-form")) {
    return;
  }

  event.preventDefault();

  const card = target.closest(".feed-card");
  const input = target.querySelector(".comment-input");

  if (!(input instanceof HTMLInputElement) || !card) {
    return;
  }

  const entryKey = card.getAttribute("data-entry-key");
  const text = input.value.trim();
  if (!entryKey || !text) {
    return;
  }

  state.comments.push({
    id: uid("comment"),
    entryKey,
    author: state.profile.name,
    text,
    createdAt: new Date().toISOString()
  });

  if (state.comments.length > MAX_COMMENTS) {
    state.comments = state.comments.slice(state.comments.length - MAX_COMMENTS);
  }

  persistAndRender();
}

function renderApp() {
  renderProfileCard();
  renderGroupSelects();
  renderStats();
  renderGroups();
  renderMemories();
  renderTimeline();
  renderFeed();
  renderLeaderboard();
}

function renderProfileCard() {
  const name = state.profile.name || "Night Explorer";
  const bio = state.profile.bio || "Add a short bio to personalize your profile.";

  refs.profileDisplayName.textContent = name;
  refs.profileDisplayBio.textContent = bio;
  refs.profileAvatar.textContent = getInitials(name);
  refs.profileName.value = name;
  refs.profileBio.value = state.profile.bio || "";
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
  const streak = getActivityStreakDays();
  const comments = state.comments.length;

  const stats = [
    { label: "Tonight", value: `${tonightDrinks} drinks` },
    { label: "All time", value: `${totalDrinks} drinks` },
    { label: "Top beverage", value: topDrink || "N/A" },
    { label: "Memories", value: `${memories} photos` },
    { label: "Groups", value: `${groups} groups` },
    { label: "Streak", value: `${streak} day${streak === 1 ? "" : "s"}` },
    { label: "Comments", value: `${comments} total` }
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

function renderTimeline() {
  const entries = getFeedEntries().sort(
    (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
  );

  if (entries.length === 0) {
    refs.timelineList.innerHTML =
      `<li class="timeline-empty">No route yet. Log a drink or add a memory to begin your night timeline.</li>`;
    return;
  }

  let cumulativeDrinks = 0;
  refs.timelineList.innerHTML = entries
    .map((entry, index) => {
      if (entry.kind === "drink") {
        cumulativeDrinks += entry.count;
      }

      const shareMeta = entry.groupName ? ` • Shared to ${entry.groupName}` : "";
      const detail = `${formatDateTime(entry.createdAt)}${shareMeta} • Total drinks: ${cumulativeDrinks}`;

      return `
        <li class="timeline-item">
          <p class="timeline-title">Stop ${index + 1}: ${escapeHtml(entry.title)}</p>
          <p class="timeline-meta">${escapeHtml(detail)}</p>
        </li>
      `;
    })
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
    const article = card.querySelector(".feed-card");
    const title = card.querySelector(".feed-title");
    const meta = card.querySelector(".feed-meta");
    const badge = card.querySelector(".badge");
    const body = card.querySelector(".feed-body");
    const photo = card.querySelector(".feed-photo");
    const commentForm = card.querySelector(".comment-form");
    const commentsList = card.querySelector(".comments-list");

    if (!article || !title || !meta || !badge || !body || !commentForm || !commentsList) {
      return;
    }

    article.setAttribute("data-entry-key", entry.entryKey);
    title.textContent = entry.title;
    meta.textContent = `${state.profile.name} • ${formatRelativeTime(
      entry.createdAt
    )} • ${formatDateTime(entry.createdAt)}`;
    badge.textContent = entry.groupName ? `Group: ${entry.groupName}` : "Personal";
    body.textContent = entry.body;

    if (entry.photoUrl && photo) {
      photo.src = entry.photoUrl;
      photo.alt = entry.photoAlt || "Memory photo";
    } else if (photo) {
      photo.remove();
    }

    hydrateReactionButtons(card, entry.entryKey);
    hydrateCommentsList(commentsList, entry.entryKey);
    commentForm.setAttribute("data-entry-key", entry.entryKey);

    refs.activityFeed.appendChild(card);
  });
}

function hydrateReactionButtons(card, entryKey) {
  const buttons = card.querySelectorAll(".reaction-btn");

  buttons.forEach((button) => {
    const reaction = button.getAttribute("data-reaction");
    if (!reaction) {
      return;
    }

    const countNode = button.querySelector(".reaction-count");
    if (countNode) {
      countNode.textContent = String(getReactionCount(entryKey, reaction));
    }

    if (isReactionActive(entryKey, reaction)) {
      button.classList.add("active");
    }
  });
}

function hydrateCommentsList(container, entryKey) {
  const comments = getCommentsForEntry(entryKey);
  if (comments.length === 0) {
    container.innerHTML = "";
    return;
  }

  container.innerHTML = comments
    .slice(-4)
    .reverse()
    .map(
      (comment) => `
        <article class="comment-item">
          <p class="comment-meta">${escapeHtml(comment.author)} • ${escapeHtml(
            formatRelativeTime(comment.createdAt)
          )}</p>
          <p class="comment-body">${escapeHtml(comment.text)}</p>
        </article>
      `
    )
    .join("");
}

function renderLeaderboard() {
  const leaderboard = getLeaderboardEntries();

  if (leaderboard.length === 0) {
    refs.leaderboardList.innerHTML =
      `<li class="leaderboard-empty">Leaderboard will appear after activity.</li>`;
    return;
  }

  refs.leaderboardList.innerHTML = leaderboard
    .map((entry, index) => {
      return `
        <li class="leaderboard-item">
          <span class="leaderboard-rank">${index + 1}</span>
          <div>
            <p class="leaderboard-name">${escapeHtml(entry.name)}</p>
            <p class="leaderboard-meta">${escapeHtml(entry.meta)}</p>
          </div>
          <span class="leaderboard-score">${entry.score} pts</span>
        </li>
      `;
    })
    .join("");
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
      entryKey: `drink:${entry.id}`,
      kind: "drink",
      title,
      body,
      count: entry.count,
      groupName,
      photoUrl: null,
      createdAt: entry.createdAt
    };
  });

  const photoEntries = state.photos.map((entry) => {
    const groupName = getGroupName(entry.groupId);

    return {
      id: entry.id,
      entryKey: `photo:${entry.id}`,
      kind: "photo",
      title: "Photo memory",
      body: entry.caption || "Saved a photo from tonight.",
      count: 0,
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

function getLeaderboardEntries() {
  const you = {
    name: state.profile.name,
    score: getUserWeeklyScore(),
    meta: `${state.drinks.length} logs • ${state.photos.length} photos • ${state.comments.length} comments`
  };

  const friends = STARTER_FRIENDS.map((friend, index) => {
    const socialBoost = (state.groups.length + state.photos.length + index) % 6;
    const score = friend.baseScore + socialBoost;

    return {
      name: friend.name,
      score,
      meta: friend.meta
    };
  });

  return [you, ...friends]
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);
}

function getUserWeeklyScore() {
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

  const drinksScore = state.drinks
    .filter((entry) => new Date(entry.createdAt).getTime() >= weekAgo)
    .reduce((runningTotal, entry) => runningTotal + entry.count, 0);

  const photosScore = state.photos.filter(
    (entry) => new Date(entry.createdAt).getTime() >= weekAgo
  ).length;

  const commentsScore = state.comments.filter(
    (entry) => new Date(entry.createdAt).getTime() >= weekAgo
  ).length;

  const reactionsScore = Object.values(state.reactionToggles).reduce(
    (runningTotal, entry) =>
      runningTotal +
      Object.values(entry).filter((isActive) => isActive === true).length,
    0
  );

  return drinksScore + photosScore * 2 + commentsScore + reactionsScore;
}

function getActivityStreakDays() {
  const dayKeys = new Set(
    [...state.drinks, ...state.photos].map((entry) => getDayKey(entry.createdAt))
  );

  if (dayKeys.size === 0) {
    return 0;
  }

  let streak = 0;
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);

  while (true) {
    const key = getDayKey(cursor.toISOString());
    if (!dayKeys.has(key)) {
      break;
    }
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return streak;
}

function getCommentsForEntry(entryKey) {
  return state.comments
    .filter((comment) => comment.entryKey === entryKey)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
}

function toggleReaction(entryKey, reaction) {
  const toggles = state.reactionToggles[entryKey] || {};
  const nextValue = !Boolean(toggles[reaction]);
  toggles[reaction] = nextValue;

  if (!nextValue) {
    delete toggles[reaction];
  }

  if (Object.keys(toggles).length === 0) {
    delete state.reactionToggles[entryKey];
    return;
  }

  state.reactionToggles[entryKey] = toggles;
}

function getReactionCount(entryKey, reaction) {
  const base = seededReactionCount(entryKey, reaction);
  const mine = isReactionActive(entryKey, reaction) ? 1 : 0;
  return base + mine;
}

function isReactionActive(entryKey, reaction) {
  return Boolean(state.reactionToggles[entryKey]?.[reaction]);
}

function seededReactionCount(entryKey, reaction) {
  const hash = stableHash(`${entryKey}:${reaction}`);
  return hash % 4;
}

function stableHash(value) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(index);
    hash |= 0;
  }
  return Math.abs(hash);
}

function seedStarterGroups() {
  if (state.groups.length > 0) {
    return;
  }

  state.groups = [...STARTER_GROUPS];
  state.activeGroupId = STARTER_GROUPS[0].id;
  saveState(state);
}

function getInitials(name) {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);

  return parts.map((part) => part[0].toUpperCase()).join("") || "NS";
}

function getDayKey(isoString) {
  const date = new Date(isoString);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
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
      comments: Array.isArray(parsed.comments) ? parsed.comments : [],
      reactionToggles:
        parsed.reactionToggles && typeof parsed.reactionToggles === "object"
          ? parsed.reactionToggles
          : {},
      profile:
        parsed.profile && typeof parsed.profile === "object"
          ? {
              name:
                typeof parsed.profile.name === "string" && parsed.profile.name.trim()
                  ? parsed.profile.name.trim()
                  : "Night Explorer",
              bio:
                typeof parsed.profile.bio === "string" ? parsed.profile.bio.trim() : ""
            }
          : { name: "Night Explorer", bio: "" },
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
    comments: [],
    reactionToggles: {},
    profile: {
      name: "Night Explorer",
      bio: ""
    },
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
