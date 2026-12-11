(function () {
  "use strict";

  const DATA_URL = "./data.json";
  const ALL_ROLES = "全部";
  const ALL_STYLES = "全部";
  const FILTER_CATEGORIES = [ALL_ROLES, "妆娘", "毛娘", "摄影", "道具"];

  const PALETTES = [
    { key: "rose", glow: "rgba(255, 174, 207, 0.42)" },
    { key: "peach", glow: "rgba(255, 201, 177, 0.36)" },
    { key: "lilac", glow: "rgba(194, 170, 255, 0.38)" },
    { key: "sky", glow: "rgba(169, 207, 255, 0.34)" },
    { key: "mint", glow: "rgba(158, 225, 200, 0.32)" },
    { key: "butter", glow: "rgba(255, 222, 154, 0.36)" }
  ];

  const ICONS = {
    pin: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 21s6.5-5.7 6.5-11A6.5 6.5 0 0 0 5.5 10c0 5.3 6.5 11 6.5 11Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="10" r="2.2" stroke="currentColor" stroke-width="1.6"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h13M13.5 6.5 19 12l-5.5 5.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  const elements = {
    cardGrid: document.getElementById("cardGrid"),
    filters: document.getElementById("filters"),
    loadState: document.getElementById("loadState"),
    errorState: document.getElementById("errorState"),
    errorMessage: document.getElementById("errorMessage"),
    emptyState: document.getElementById("emptyState"),
    emptyTitle: document.getElementById("emptyTitle"),
    emptyMessage: document.getElementById("emptyMessage"),
    retryButton: document.getElementById("retryButton"),
    artistCount: document.getElementById("artistCount"),
    updateDate: document.getElementById("updateDate"),
    contactDialog: document.getElementById("contactDialog"),
    dialogClose: document.getElementById("dialogClose"),
    dialogAvatar: document.getElementById("dialogAvatar"),
    dialogName: document.getElementById("dialogName"),
    dialogRole: document.getElementById("dialogRole"),
    dialogPlatform: document.getElementById("dialogPlatform"),
    dialogAccount: document.getElementById("dialogAccount"),
    dialogNote: document.getElementById("dialogNote"),
    copyButton: document.getElementById("copyButton"),
    profileLink: document.getElementById("profileLink"),
    copyFeedback: document.getElementById("copyFeedback"),
    styleFilter: document.getElementById("styleFilter"),
    styleViewport: document.getElementById("styleViewport"),
    styleTrack: document.getElementById("styleTrack"),
    styleAllButton: document.getElementById("styleAllButton")
  };

  const state = {
    artists: [],
    activeRole: ALL_ROLES,
    activeStyle: ALL_STYLES,
    currentArtist: null,
    copyResetTimer: 0
  };

  let renderToken = 0;
  let renderTimer = 0;

  init();

  function init() {
    initSplash();
    bindDialogEvents();
    bindStyleFilter();
    bindStyleRail();
    elements.retryButton.addEventListener("click", loadArtists);
    loadArtists();
  }

  function bindStyleFilter() {
    elements.styleAllButton.addEventListener("click", () => {
      smoothScrollStyleRail(0);
      resetFilters();
    });
  }

  function syncRoleFilter() {
    elements.filters.querySelectorAll(".filter-button").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.role === state.activeRole));
    });
  }

  function resetFilters() {
    if (state.activeRole === ALL_ROLES && state.activeStyle === ALL_STYLES) {
      return false;
    }

    state.activeRole = ALL_ROLES;
    state.activeStyle = ALL_STYLES;
    syncRoleFilter();
    syncStyleFilter();
    renderCards({ animate: true });
    return true;
  }

  function initSplash() {
    const splash = document.getElementById("splash");
    if (!splash) {
      return;
    }

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      splash.remove();
      return;
    }

    document.body.classList.add("is-splashing");
    let dismissed = false;

    const dismiss = () => {
      if (dismissed) {
        return;
      }
      dismissed = true;
      document.body.classList.remove("is-splashing");
      splash.remove();
    };

    const fallback = window.setTimeout(dismiss, 3600);

    splash.addEventListener("animationend", (event) => {
      if (event.animationName === "splashExit") {
        window.clearTimeout(fallback);
        dismiss();
      }
    });
  }

  async function loadArtists() {
    showLoading();

    try {
      const response = await fetch(DATA_URL, { cache: "no-store" });
      if (!response.ok) {
        throw new Error("HTTP " + response.status);
      }

      const data = await response.json();
      if (!Array.isArray(data.artists)) {
        throw new Error("data.json 缺少 artists 数组。");
      }

      const artists = data.artists.map(normalizeArtist).filter(Boolean);
      if (artists.length !== data.artists.length) {
        console.warn("图鉴中有部分档案缺少 name，已自动跳过。");
      }

      state.artists = artists;
      updatePageMeta(data.meta && typeof data.meta === "object" ? data.meta : {});
      buildFilters();
      buildStyleFilter();
      renderCards();
      finishLoading();
    } catch (error) {
      console.error("图鉴数据加载失败：", error);
      showError(error);
    }
  }

  function normalizeArtist(artist) {
    if (!artist || typeof artist !== "object") {
      return null;
    }

    const name = toText(artist.name);
    if (!name) {
      return null;
    }

    return {
      id: toText(artist.id),
      name,
      role: getRoleLabel(artist.role),
      avatar: toText(artist.avatar),
      image: toText(artist.image),
      location: toText(artist.location),
      status: toText(artist.status),
      styles: normalizeStyles(artist.style !== undefined ? artist.style : artist.styles),
      price: toText(artist.price),
      priceNote: toText(artist.priceNote),
      contact: normalizeContact(artist.contact)
    };
  }

  function normalizeStyles(styles) {
    if (Array.isArray(styles)) {
      return styles.map(toText).filter(Boolean);
    }

    if (typeof styles === "string") {
      return styles
        .split(/[,，、/]/)
        .map((style) => style.trim())
        .filter(Boolean);
    }

    return [];
  }

  function normalizeContact(contact) {
    const value = contact && typeof contact === "object" ? contact : {};

    return {
      platform: toText(value.platform) || "联系方式",
      account: toText(value.account),
      note: toText(value.note) || "复制账号后，移步对应平台联系。",
      url: toText(value.url)
    };
  }

  function toText(value) {
    if (value === null || value === undefined) {
      return "";
    }
    return String(value).trim();
  }

  function getRoleLabel(role) {
    const raw = Array.isArray(role) ? role.map(toText).filter(Boolean).join(" · ") : toText(role);
    return raw || "创作者";
  }

  function getRoleTokens(role) {
    return getRoleLabel(role)
      .split(/\s*[\/·、,，|]\s*/)
      .map((token) => token.trim())
      .filter(Boolean);
  }

  function updatePageMeta(meta) {
    const count = state.artists.length;
    elements.artistCount.textContent = String(count).padStart(2, "0");

    const updatedAt = toText(meta.updatedAt);
    elements.updateDate.textContent = updatedAt || "刚刚";
    if (updatedAt) {
      const dateValue = /^\d{4}[./-]\d{1,2}[./-]\d{1,2}$/.test(updatedAt)
        ? updatedAt.replace(/[./]/g, "-")
        : updatedAt;
      elements.updateDate.setAttribute("datetime", dateValue);
    } else {
      elements.updateDate.removeAttribute("datetime");
    }
  }

  function buildFilters() {
    if (!FILTER_CATEGORIES.includes(state.activeRole)) {
      state.activeRole = ALL_ROLES;
    }

    elements.filters.replaceChildren();
    elements.filters.hidden = false;

    FILTER_CATEGORIES.forEach((role) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "filter-button";
      button.textContent = role;
      button.dataset.role = role;
      button.setAttribute("aria-pressed", String(role === state.activeRole));
      button.addEventListener("click", () => {
        if (role === ALL_ROLES) {
          smoothScrollStyleRail(0);
          resetFilters();
          return;
        }

        if (state.activeRole === role) {
          return;
        }

        state.activeRole = role;
        syncRoleFilter();
        renderCards({ animate: true });
      });
      elements.filters.append(button);
    });
  }

  function buildStyleFilter() {
    const styles = collectStyles(state.artists);

    if (!styles.includes(state.activeStyle)) {
      state.activeStyle = ALL_STYLES;
    }

    elements.styleTrack.replaceChildren();

    styles.forEach((style, index) => {
      const palette = PALETTES[index % PALETTES.length];
      const button = document.createElement("button");
      button.type = "button";
      button.className = "style-chip style-chip--" + palette.key;
      button.dataset.style = style;
      button.setAttribute("aria-pressed", String(style === state.activeStyle));
      button.setAttribute("aria-label", "按风格筛选：" + style);

      const circle = document.createElement("span");
      circle.className = "style-chip__circle";
      circle.setAttribute("aria-hidden", "true");

      const mark = document.createElement("span");
      mark.className = "style-chip__mark";
      mark.textContent = getStyleMark(style);
      circle.append(mark);

      const label = document.createElement("span");
      label.className = "style-chip__label";
      label.textContent = style;

      button.append(circle, label);
      button.addEventListener("click", () => {
        if (state.activeStyle === style) {
          return;
        }

        state.activeStyle = style;
        syncStyleFilter();
        centerStyleChip(button);
        renderCards({ animate: true });
      });
      elements.styleTrack.append(button);
    });

    elements.styleFilter.hidden = styles.length === 0;
    syncStyleFilter();
  }

  function collectStyles(artists) {
    const styles = [];
    artists.forEach((artist) => {
      artist.styles.forEach((style) => {
        if (!styles.includes(style)) {
          styles.push(style);
        }
      });
    });
    return styles;
  }

  function getStyleMark(style) {
    const latin = style.match(/^[A-Za-z]+/);
    if (latin) {
      return latin[0].slice(0, 2).toUpperCase();
    }
    return Array.from(style)[0] || "·";
  }

  function syncStyleFilter() {
    elements.styleAllButton.setAttribute("aria-pressed", String(state.activeStyle === ALL_STYLES));
    elements.styleTrack.querySelectorAll(".style-chip").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.style === state.activeStyle));
    });
  }

  function centerStyleChip(button) {
    const viewport = elements.styleViewport;
    const viewportRect = viewport.getBoundingClientRect();
    const buttonRect = button.getBoundingClientRect();
    const target = viewport.scrollLeft + buttonRect.left - viewportRect.left -
      (viewport.clientWidth - buttonRect.width) / 2;

    smoothScrollStyleRail(Math.max(0, target));
  }

  function smoothScrollStyleRail(left) {
    const viewport = elements.styleViewport;
    const max = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
    const target = Math.min(max, Math.max(0, left));

    if (typeof viewport.scrollTo === "function") {
      viewport.scrollTo({ left: target, behavior: "smooth" });
    } else {
      viewport.scrollLeft = target;
    }
  }

  function getVisibleArtists() {
    const roleFiltered = state.activeRole === ALL_ROLES
      ? state.artists
      : state.artists.filter((artist) => getRoleTokens(artist.role).includes(state.activeRole));

    if (state.activeStyle === ALL_STYLES) {
      return roleFiltered;
    }

    return roleFiltered.filter((artist) => artist.styles.includes(state.activeStyle));
  }

  function renderCards(options = {}) {
    const animate = options.animate === true;
    const token = ++renderToken;

    if (animate && elements.cardGrid.querySelector(".artist-card")) {
      elements.cardGrid.classList.add("is-filtering");
      window.clearTimeout(renderTimer);
      renderTimer = window.setTimeout(() => {
        if (token !== renderToken) {
          return;
        }
        paintCards();
        window.requestAnimationFrame(() => {
          elements.cardGrid.classList.remove("is-filtering");
        });
      }, 170);
      return;
    }

    paintCards();
  }

  function paintCards() {
    const visibleArtists = getVisibleArtists();
    const originalIndexes = new Map(state.artists.map((artist, index) => [artist, index]));
    const fragment = document.createDocumentFragment();

    visibleArtists.forEach((artist, visibleIndex) => {
      const originalIndex = originalIndexes.get(artist);
      const card = createCard(artist, originalIndex, visibleIndex);
      card.style.setProperty("--card-delay", Math.min(visibleIndex, 6) * 32 + "ms");
      fragment.append(card);
    });

    elements.cardGrid.replaceChildren(fragment);
    elements.cardGrid.dataset.count = String(visibleArtists.length);

    const isEmpty = visibleArtists.length === 0;
    if (isEmpty) {
      updateEmptyState();
    }
    elements.emptyState.hidden = !isEmpty;
    elements.cardGrid.hidden = isEmpty;
    elements.cardGrid.classList.remove("is-filtering");
    elements.cardGrid.setAttribute("aria-busy", "false");
  }

  function updateEmptyState() {
    elements.emptyTitle.textContent = "暂无数据";
    const labels = [];

    if (state.activeRole !== ALL_ROLES) {
      labels.push(state.activeRole);
    }
    if (state.activeStyle !== ALL_STYLES) {
      labels.push(state.activeStyle);
    }

    if (labels.length === 0) {
      elements.emptyMessage.textContent = "图鉴正在筹备中，欢迎点击「免费入驻」成为第一位入驻者。";
      return;
    }

    elements.emptyMessage.textContent =
      "「" + labels.join(" · ") + "」暂时没有匹配的创作者，试试其他分类或点击「全部」。";
  }

  function bindStyleRail() {
    const viewport = elements.styleViewport;
    if (!viewport) {
      return;
    }

    let pointerActive = false;
    let pointerId = null;
    let startX = 0;
    let startScroll = 0;
    let didDrag = false;
    let suppressClickUntil = 0;
    let wheelTarget = null;
    let wheelFrame = 0;
    let dragTarget = null;
    let dragFrame = 0;

    const cancelWheel = () => {
      wheelTarget = null;
      if (wheelFrame) {
        window.cancelAnimationFrame(wheelFrame);
        wheelFrame = 0;
      }
    };

    const cancelDragFrame = () => {
      if (dragFrame) {
        window.cancelAnimationFrame(dragFrame);
        dragFrame = 0;
      }
    };

    const commitDrag = () => {
      dragFrame = 0;
      if (dragTarget === null) {
        return;
      }
      viewport.scrollLeft = dragTarget;
      dragTarget = null;
    };

    const animateWheel = () => {
      wheelFrame = 0;
      if (wheelTarget === null) {
        return;
      }

      const diff = wheelTarget - viewport.scrollLeft;
      if (Math.abs(diff) < 0.5) {
        viewport.scrollLeft = wheelTarget;
        wheelTarget = null;
        return;
      }

      viewport.scrollLeft += diff * 0.26;
      wheelFrame = window.requestAnimationFrame(animateWheel);
    };

    viewport.addEventListener("pointerdown", (event) => {
      if (event.pointerType !== "mouse" || event.button !== 0) {
        return;
      }

      cancelWheel();
      cancelDragFrame();
      pointerActive = true;
      pointerId = event.pointerId;
      startX = event.clientX;
      startScroll = viewport.scrollLeft;
      didDrag = false;
      dragTarget = null;
    });

    viewport.addEventListener("pointermove", (event) => {
      if (!pointerActive || event.pointerId !== pointerId) {
        return;
      }

      const delta = event.clientX - startX;
      if (!didDrag && Math.abs(delta) > 5) {
        didDrag = true;
        viewport.classList.add("is-dragging");
        try {
          viewport.setPointerCapture(pointerId);
        } catch (error) {
          // Pointer capture can be unavailable on older browsers.
        }
      }

      if (!didDrag) {
        return;
      }

      event.preventDefault();
      const max = viewport.scrollWidth - viewport.clientWidth;
      dragTarget = Math.min(max, Math.max(0, startScroll - delta));
      if (!dragFrame) {
        dragFrame = window.requestAnimationFrame(commitDrag);
      }
    });

    const finishDrag = (event) => {
      if (!pointerActive || event.pointerId !== pointerId) {
        return;
      }

      pointerActive = false;
      viewport.classList.remove("is-dragging");
      cancelDragFrame();
      if (dragTarget !== null) {
        viewport.scrollLeft = dragTarget;
        dragTarget = null;
      }
      if (viewport.hasPointerCapture(pointerId)) {
        viewport.releasePointerCapture(pointerId);
      }
      pointerId = null;

      if (didDrag) {
        suppressClickUntil = performance.now() + 260;
      }
      didDrag = false;
    };

    viewport.addEventListener("pointerup", finishDrag);
    viewport.addEventListener("pointercancel", finishDrag);
    window.addEventListener("pointerup", finishDrag);

    viewport.addEventListener("click", (event) => {
      if (performance.now() >= suppressClickUntil) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
    }, true);

    elements.styleFilter.addEventListener("wheel", (event) => {
      if (event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) {
        return;
      }

      const max = viewport.scrollWidth - viewport.clientWidth;
      if (max <= 0) {
        return;
      }

      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientWidth : 1;
      const delta = event.deltaY * unit;
      const atStart = viewport.scrollLeft <= 0 && delta < 0;
      const atEnd = viewport.scrollLeft >= max - 1 && delta > 0;

      if (!delta || atStart || atEnd) {
        return;
      }

      event.preventDefault();
      const base = wheelTarget === null ? viewport.scrollLeft : wheelTarget;
      wheelTarget = Math.min(max, Math.max(0, base + delta));
      if (!wheelFrame) {
        wheelFrame = window.requestAnimationFrame(animateWheel);
      }
    }, { passive: false });
  }

  function createCard(artist, originalIndex, visibleIndex) {
    const palette = getPalette(artist.name);
    const card = document.createElement("article");
    card.className = "artist-card";

    const headingId = "artist-name-" + originalIndex;
    card.setAttribute("aria-labelledby", headingId);

    const media = document.createElement("div");
    media.className = "artist-media artist-media--" + palette.key;

    if (artist.image && isImageSource(artist.image)) {
      const image = document.createElement("img");
      image.alt = artist.name + "的作品展示占位图";
      image.loading = visibleIndex === 0 ? "eager" : "lazy";
      image.decoding = "async";
      image.referrerPolicy = "no-referrer";
      image.addEventListener("load", () => {
        media.classList.add("has-image");
      });
      image.addEventListener("error", () => {
        image.remove();
      });
      image.src = artist.image;
      media.append(image);
    }

    const mediaLabel = document.createElement("span");
    mediaLabel.className = "artist-media__label";
    mediaLabel.setAttribute("aria-hidden", "true");
    mediaLabel.textContent = "作品展示";
    media.append(mediaLabel);

    const body = document.createElement("div");
    body.className = "artist-body";

    const head = document.createElement("div");
    head.className = "artist-head";

    const identity = document.createElement("div");
    identity.className = "identity";

    const nameLine = document.createElement("div");
    nameLine.className = "name-line";

    const name = document.createElement("h2");
    name.className = "artist-name";
    name.id = headingId;
    name.textContent = artist.name;

    const role = document.createElement("span");
    role.className = "role-pill";
    role.textContent = artist.role;

    nameLine.append(name, role);
    identity.append(nameLine);

    const meta = document.createElement("p");
    meta.className = "artist-meta";

    if (artist.location) {
      meta.insertAdjacentHTML("beforeend", ICONS.pin);
      const location = document.createElement("span");
      location.textContent = artist.location;
      meta.append(location);
    }

    if (artist.location && artist.status) {
      const separator = document.createElement("span");
      separator.className = "meta-separator";
      separator.setAttribute("aria-hidden", "true");
      separator.textContent = "·";
      meta.append(separator);
    }

    if (artist.status) {
      const status = document.createElement("span");
      status.className = "status " + (isAvailable(artist.status) ? "status--open" : "status--busy");
      status.textContent = artist.status;
      meta.append(status);
    }

    if (meta.childNodes.length > 0) {
      identity.append(meta);
    }

    head.append(identity);

    const cardNumber = document.createElement("span");
    cardNumber.className = "card-number";
    cardNumber.setAttribute("aria-hidden", "true");
    cardNumber.textContent = "NO." + String(originalIndex + 1).padStart(2, "0");
    head.append(cardNumber);

    const styleList = document.createElement("div");
    styleList.className = "style-list";
    styleList.setAttribute("aria-label", "擅长风格");
    artist.styles.forEach((style) => {
      const tag = document.createElement("span");
      tag.className = "style-tag";
      tag.textContent = style;
      styleList.append(tag);
    });

    const footer = document.createElement("div");
    footer.className = "card-footer";

    const price = document.createElement("div");
    price.className = "price";

    const priceLabel = document.createElement("span");
    priceLabel.className = "price-label";
    priceLabel.textContent = "参考价格";

    const priceValue = document.createElement("p");
    priceValue.className = "price-value";
    priceValue.textContent = artist.price || "价格私聊";

    price.append(priceLabel, priceValue);

    if (artist.priceNote) {
      const priceNote = document.createElement("p");
      priceNote.className = "price-note";
      priceNote.textContent = artist.priceNote;
      price.append(priceNote);
    }

    const contactButton = document.createElement("button");
    contactButton.type = "button";
    contactButton.className = "contact-button";
    contactButton.setAttribute("aria-haspopup", "dialog");
    contactButton.setAttribute("aria-label", "联系" + artist.name);
    contactButton.innerHTML = "<span>联系Ta</span>" + ICONS.arrow;
    contactButton.addEventListener("click", () => openContact(artist, palette));

    footer.append(price, contactButton);
    body.append(head, styleList, footer);
    card.append(media, body);

    return card;
  }

  function isAvailable(status) {
    return /可约|接单/.test(status) && !/不可约|已满|排满/.test(status);
  }

  function getPalette(name) {
    let hash = 0;
    for (const character of String(name)) {
      hash = (hash * 31 + character.codePointAt(0)) >>> 0;
    }
    return PALETTES[hash % PALETTES.length];
  }

  function getFallbackAvatar(name) {
    return Array.from(name)[0] || "✧";
  }

  function isImageSource(value) {
    return /^(?:https?:\/\/|data:image\/|\.{0,2}\/)/i.test(value);
  }

  function showLoading() {
    elements.loadState.hidden = false;
    elements.errorState.hidden = true;
    elements.emptyState.hidden = true;
    elements.styleFilter.hidden = true;
    elements.cardGrid.setAttribute("aria-busy", "true");

    if (elements.filters.children.length > 0) {
      elements.filters.hidden = true;
    }

    elements.retryButton.disabled = true;
    elements.retryButton.textContent = "重试中…";
  }

  function finishLoading() {
    elements.loadState.hidden = true;
    elements.errorState.hidden = true;
    elements.cardGrid.setAttribute("aria-busy", "false");
  }

  function showError(error) {
    elements.loadState.hidden = true;
    elements.errorState.hidden = false;
    elements.emptyState.hidden = true;
    elements.styleFilter.hidden = true;
    elements.cardGrid.setAttribute("aria-busy", "false");
    elements.cardGrid.replaceChildren();
    elements.filters.replaceChildren();
    elements.filters.hidden = true;
    state.artists = [];
    elements.artistCount.textContent = "—";
    elements.updateDate.textContent = "—";
    elements.retryButton.disabled = false;
    elements.retryButton.textContent = "再试一次";
    elements.errorMessage.textContent = getErrorMessage(error);
  }

  function getErrorMessage(error) {
    if (window.location.protocol === "file:") {
      return "浏览器不允许网页直接读取本地 data.json。请在当前文件夹启动一个本地服务器，例如运行 python -m http.server 8000，再打开 http://localhost:8000。";
    }

    if (error instanceof SyntaxError) {
      return "data.json 的格式有误，请检查逗号、引号和括号是否完整。";
    }

    if (error && /^HTTP \d+/.test(error.message)) {
      return "没能读取 data.json（" + error.message + "），请确认文件已经上传，并与网页放在同一目录。";
    }

    return "请确认 data.json 与网页位于同一目录，且文件内容使用的是有效 JSON 格式。";
  }

  function openContact(artist, palette) {
    state.currentArtist = artist;
    const contact = artist.contact;
    const avatar = elements.dialogAvatar;

    PALETTES.forEach((item) => avatar.classList.remove("avatar--" + item.key));
    avatar.classList.add("avatar--" + palette.key);
    avatar.replaceChildren();
    if (isImageSource(artist.avatar)) {
      const image = document.createElement("img");
      image.src = artist.avatar;
      image.alt = "";
      image.addEventListener("error", () => {
        image.remove();
        avatar.textContent = getFallbackAvatar(artist.name);
      });
      avatar.append(image);
    } else {
      avatar.textContent = artist.avatar || getFallbackAvatar(artist.name);
    }

    elements.dialogName.textContent = artist.name;
    elements.dialogPlatform.textContent = contact.platform;
    elements.dialogRole.textContent = [artist.role, artist.location, artist.status]
      .filter(Boolean)
      .join(" · ");
    elements.dialogAccount.textContent = contact.account || "暂未公开联系方式";
    elements.dialogNote.textContent = contact.note;
    elements.copyFeedback.textContent = "";
    resetCopyButton();

    const hasAccount = Boolean(contact.account);
    elements.copyButton.disabled = !hasAccount;
    elements.copyButton.textContent = hasAccount ? getCopyLabel(contact.platform) : "暂无联系方式";

    const safeUrl = /^https?:\/\//i.test(contact.url) ? contact.url : "";
    if (safeUrl) {
      elements.profileLink.href = safeUrl;
      elements.profileLink.hidden = false;
    } else {
      elements.profileLink.hidden = true;
      elements.profileLink.removeAttribute("href");
    }

    if (typeof elements.contactDialog.showModal === "function") {
      if (!elements.contactDialog.open) {
        elements.contactDialog.showModal();
      }
    } else {
      elements.contactDialog.setAttribute("open", "");
    }

    syncBodyLock();
    window.requestAnimationFrame(() => {
      if (hasAccount) {
        elements.copyButton.focus({ preventScroll: true });
      } else {
        elements.dialogClose.focus({ preventScroll: true });
      }
    });
  }

  function getCopyLabel(platform) {
    if (platform.includes("微信")) {
      return "复制微信号";
    }
    if (platform.includes("小红书")) {
      return "复制小红书号";
    }
    if (/B站|哔哩|bilibili/i.test(platform)) {
      return "复制 B 站账号";
    }
    return "复制账号";
  }

  function resetCopyButton() {
    window.clearTimeout(state.copyResetTimer);
    elements.copyButton.classList.remove("is-copied");
  }

  function closeContactDialog() {
    if (typeof elements.contactDialog.close === "function" && elements.contactDialog.open) {
      elements.contactDialog.close();
    } else {
      elements.contactDialog.removeAttribute("open");
      syncBodyLock();
    }
  }

  function syncBodyLock() {
    document.body.classList.toggle("is-locked", elements.contactDialog.open);
  }

  function bindDialogEvents() {
    elements.dialogClose.addEventListener("click", closeContactDialog);

    elements.contactDialog.addEventListener("click", (event) => {
      if (event.target === elements.contactDialog) {
        closeContactDialog();
      }
    });

    elements.contactDialog.addEventListener("close", () => {
      syncBodyLock();
      window.clearTimeout(state.copyResetTimer);
      state.currentArtist = null;
      elements.copyFeedback.textContent = "";
      elements.copyButton.classList.remove("is-copied");
    });

    elements.copyButton.addEventListener("click", copyCurrentAccount);

    elements.profileLink.addEventListener("click", () => {
      closeContactDialog();
    });
  }

  async function copyCurrentAccount() {
    const artist = state.currentArtist;
    if (!artist || !artist.contact.account) {
      return;
    }

    const account = artist.contact.account;
    elements.copyFeedback.textContent = "";
    elements.copyButton.classList.remove("is-copied");
    elements.copyButton.textContent = "正在复制…";

    try {
      await copyText(account);
      if (state.currentArtist !== artist) {
        return;
      }

      elements.copyButton.classList.add("is-copied");
      elements.copyButton.textContent = "已复制 ✓";
      elements.copyFeedback.textContent = "已复制：" + account;

      window.clearTimeout(state.copyResetTimer);
      state.copyResetTimer = window.setTimeout(() => {
        if (!elements.contactDialog.open || state.currentArtist !== artist) {
          return;
        }
        elements.copyButton.classList.remove("is-copied");
        elements.copyButton.textContent = getCopyLabel(artist.contact.platform);
        elements.copyFeedback.textContent = "";
      }, 2200);
    } catch (error) {
      console.error("复制失败：", error);
      if (state.currentArtist === artist) {
        elements.copyButton.classList.remove("is-copied");
        elements.copyButton.textContent = getCopyLabel(artist.contact.platform);
        elements.copyFeedback.textContent = "自动复制失败，请长按上方账号手动复制。";
      }
    }
  }

  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await withTimeout(navigator.clipboard.writeText(text), 1200);
        return;
      } catch (error) {
        // 某些浏览器会拒绝剪贴板权限，继续尝试兼容方案。
      }
    }

    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "0";
    textarea.style.left = "-9999px";
    textarea.style.opacity = "0";
    document.body.append(textarea);
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);

    const copied = document.execCommand("copy");
    textarea.remove();

    if (!copied) {
      throw new Error("浏览器不支持复制操作。");
    }
  }

  function withTimeout(promise, milliseconds) {
    return new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => {
        reject(new Error("剪贴板响应超时。"));
      }, milliseconds);

      promise.then(
        (value) => {
          window.clearTimeout(timer);
          resolve(value);
        },
        (error) => {
          window.clearTimeout(timer);
          reject(error);
        }
      );
    });
  }
})();
