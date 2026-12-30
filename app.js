(function () {
  "use strict";

  const CONFIG = window.CIYUAN_CONFIG || {};
  const DATA_URL = String(CONFIG.dataEndpoint || "").trim();
  const IMAGE_URL = String(
    CONFIG.imageEndpoint ||
    (DATA_URL ? new URL("image/", DATA_URL).toString() : "")
  ).trim().replace(/\/+$/, "/");
  const ALL_ROLES = "全部";
  const ALL_STYLES = "全部";
  const FILTER_CATEGORIES = [ALL_ROLES, "妆娘", "毛娘", "摄影", "道具"];
  // 固定基础风格：不依赖 data.json，任何情况下都显示。
  const baseStyles = [
    "甜妹",
    "JK",
    "日系",
    "少年感",
    "洛丽塔",
    "伪素颜",
    "古风",
    "万用毛",
    "造型定制",
    "双马尾",
    "公主切"
  ];

  const CONTACT_NOTE_BY_ROLE = Object.freeze({
    妆娘: "添加请备注「漫展约妆」",
    毛娘: "添加请备注「假发定制/约毛」",
    摄影: "添加请备注「约拍/漫展摄影」",
    道具: "添加请备注「道具定制」"
  });
  const DEFAULT_CONTACT_NOTE = "添加请备注「次元指南入驻」";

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
    contactDialog: document.getElementById("contactDialog"),
    dialogClose: document.getElementById("dialogClose"),
    dialogAvatar: document.getElementById("dialogAvatar"),
    dialogAvatarImage: document.getElementById("dialogAvatarImage"),
    dialogAvatarFallback: document.getElementById("dialogAvatarFallback"),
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
  let styleSwiper = null;

  init();

  function init() {
    initSplash();
    bindDialogEvents();
    bindStyleFilter();
    elements.retryButton.addEventListener("click", loadArtists);
    loadArtists();
  }

  function bindStyleFilter() {
    elements.styleAllButton.addEventListener("click", () => {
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
      if (!DATA_URL) {
        throw new Error("MISSING_FEISHU_ENDPOINT");
      }

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 10000);
      let response;
      try {
        response = await fetch(DATA_URL, {
          cache: "no-store",
          headers: { Accept: "application/json" },
          signal: controller.signal
        });
      } finally {
        window.clearTimeout(timeoutId);
      }
      if (!response.ok) {
        throw new Error("HTTP " + response.status);
      }

      const data = await response.json();
      const rawArtists = mapFeishuPayload(data);

      const artists = rawArtists.map(normalizeArtist).filter(Boolean);
      if (artists.length !== rawArtists.length) {
        console.warn("飞书记录中有部分档案缺少 name，已自动跳过。");
      }

      state.artists = artists;
      buildFilters();
      buildStyleFilter();
      renderCards();
      finishLoading();
    } catch (error) {
      console.error("图鉴数据加载失败：", error);
      showError(error);
    }
  }

  function mapFeishuPayload(payload) {
    if (Array.isArray(payload)) {
      return payload
        .map((item) => (item && item.fields ? mapFeishuRecord(item) : item))
        .filter(Boolean);
    }

    if (!payload || typeof payload !== "object") {
      throw new Error("飞书 Worker 返回了空数据。");
    }

    if (payload.code !== undefined && payload.code !== 0) {
      throw new Error(payload.msg || "飞书 Worker 返回错误。");
    }

    // 兼容已经整理成 { artists: [...] } 的代理。
    if (Array.isArray(payload.artists)) {
      return payload.artists;
    }

    // 兼容两种飞书原始响应：
    // 1. { data: { has_more, items }, msg }
    // 2. { has_more, items, total }
    const data = payload.data && typeof payload.data === "object" ? payload.data : payload;
    if (Array.isArray(data.items)) {
      return data.items
        .map((record) => mapFeishuRecord(record))
        .filter(Boolean);
    }

    if (Number(data.total) === 0) {
      return [];
    }

    throw new Error("飞书 Worker 返回格式不正确，缺少 data.items。");
  }

  function getFeishuField(fields, aliases) {
    const entries = Object.entries(fields || {});
    const normalize = (value) => String(value || "")
      .toLowerCase()
      .replace(/[\s\u00a0_\-—–/\\|｜·•、,，.:：()（）[\]【】<>《》"'“”'']/g, "");

    for (const alias of aliases) {
      const normalizedAlias = normalize(alias);
      for (const [key, value] of entries) {
        if (normalize(key) === normalizedAlias) {
          return value;
        }
      }
    }

    return undefined;
  }

  function feishuText(value) {
    if (value === null || value === undefined) {
      return "";
    }

    if (typeof value === "string") {
      return value.trim();
    }

    if (typeof value === "number" || typeof value === "boolean") {
      return String(value);
    }

    if (Array.isArray(value)) {
      const richTextOnly = value.length > 0 && value.every((item) => (
        item && typeof item === "object" && typeof item.text === "string"
      ));
      const parts = Array.from(new Set(value.map(feishuText).filter(Boolean)));
      return parts.join(richTextOnly ? "" : " / ");
    }

    if (typeof value === "object") {
      if (typeof value.text === "string") {
        return value.text.trim();
      }
      if (typeof value.link === "string") {
        return (value.text || value.link).trim();
      }
      if (typeof value.name === "string" && !value.file_token) {
        return value.name.trim();
      }
      if (typeof value.value === "string") {
        return value.value.trim();
      }
    }

    return "";
  }

  function feishuList(value) {
    if (value === null || value === undefined) {
      return [];
    }

    if (Array.isArray(value)) {
      return Array.from(new Set(value.flatMap((item) => {
        if (typeof item === "string") {
          return [item.trim()];
        }
        if (item && typeof item === "object") {
          if (typeof item.text === "string") {
            return [item.text.trim()];
          }
          if (typeof item.name === "string" && !item.file_token) {
            return [item.name.trim()];
          }
          if (typeof item.value === "string") {
            return [item.value.trim()];
          }
        }
        return [];
      }).filter(Boolean)));
    }

    if (typeof value === "string") {
      return value
        .split(/[,，、/／;；|｜·]+/)
        .map((item) => item.trim())
        .filter(Boolean);
    }

    return [];
  }

  function resolveFeishuAsset(path) {
    try {
      const base = DATA_URL
        ? new URL(DATA_URL, window.location.href)
        : new URL(window.location.href);
      return new URL(path, base).href;
    } catch (error) {
      return path;
    }
  }

  function feishuImageUrls(value, imageBase) {
    const items = Array.isArray(value) ? value : [value];
    const urls = [];

    for (const item of items) {
      if (!item) {
        continue;
      }

      if (typeof item === "string") {
        if (/^https?:\/\//i.test(item)) {
          urls.push(item);
        }
        continue;
      }

      if (typeof item === "object") {
        if (typeof item.local_url === "string" && item.local_url.trim()) {
          urls.push(resolveFeishuAsset(item.local_url.trim()));
          continue;
        }

        if (item.file_token) {
          urls.push(imageBase + encodeURIComponent(item.file_token));
          continue;
        }

        const direct = [item.url, item.tmp_url, item.link].find((url) => (
          typeof url === "string" && /^https?:\/\//i.test(url)
        ));
        if (direct) {
          urls.push(direct);
          continue;
        }

        const text = feishuText(item);
        if (/^https?:\/\//i.test(text)) {
          urls.push(text);
        }
      }
    }

    return Array.from(new Set(urls));
  }

  function formatFeishuPrice(value) {
    const raw = feishuText(value);
    if (!raw) {
      return "价格私聊";
    }
    if (/^[¥￥]/.test(raw) || /元|起/.test(raw)) {
      if (/^\d+(?:\.\d+)?\s*起$/.test(raw)) {
        return "¥" + raw.replace(/\s*起$/, "") + " 起";
      }
      return raw;
    }
    if (/^\d+(?:\.\d+)?$/.test(raw)) {
      return "¥" + raw + " 起";
    }
    return raw;
  }

  function mapFeishuContact(fields) {
    const explicitPlatform = feishuText(getFeishuField(fields, ["平台", "联系平台"]));
    const raw = feishuText(getFeishuField(fields, ["联系方式", "联系", "contact"]));
    const wechat = feishuText(getFeishuField(fields, ["微信号", "微信"]));
    const qq = feishuText(getFeishuField(fields, ["QQ", "QQ号"]));
    const email = feishuText(getFeishuField(fields, ["邮箱", "电子邮件"]));
    const note = feishuText(getFeishuField(fields, ["联系备注", "添加备注"]));
    const profileUrl = feishuText(getFeishuField(fields, ["主页", "主页链接", "链接"]));

    if (wechat) {
      return { platform: "微信", account: wechat, note, url: "" };
    }
    if (qq) {
      return { platform: "QQ", account: qq, note, url: "" };
    }
    if (email) {
      return { platform: "邮箱", account: email, note, url: "" };
    }

    let platform = explicitPlatform;
    let account = raw;
    const patterns = [
      [/^(?:微信号?|vx|wx|wechat)\s*[:：]?\s*/i, "微信"],
      [/^(?:qq号?)\s*[:：]?\s*/i, "QQ"],
      [/^(?:邮箱|email|e-mail)\s*[:：]?\s*/i, "邮箱"]
    ];

    for (const [pattern, inferred] of patterns) {
      if (pattern.test(account)) {
        platform = platform || inferred;
        account = account.replace(pattern, "").trim();
        break;
      }
    }

    if (!platform && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(account)) {
      platform = "邮箱";
    } else if (!platform && /^\d{5,10}$/.test(account)) {
      platform = "QQ";
    }

    return {
      platform: platform || "联系方式",
      account,
      note,
      url: /^https?:\/\//i.test(profileUrl) ? profileUrl : ""
    };
  }

  function mapFeishuRecord(record) {
    if (!record || typeof record !== "object") {
      return null;
    }

    const fields = record.fields && typeof record.fields === "object" ? record.fields : {};
    const name = feishuText(getFeishuField(fields, [
      "名字", "圈名", "CN", "圈名/CN", "姓名", "昵称", "name", "创作者"
    ]));

    if (!name) {
      return null;
    }

    const role = feishuText(getFeishuField(fields, [
      "服务类型", "职业", "类型", "身份", "role", "type"
    ])) || "创作者";
    const imageUrls = feishuImageUrls(getFeishuField(fields, [
      "作品图", "作品图片", "图片", "展示图", "作品", "照片", "image", "images"
    ]), IMAGE_URL);
    const avatarUrls = feishuImageUrls(getFeishuField(fields, ["头像", "avatar"]), IMAGE_URL);
    const rawLocation = feishuText(getFeishuField(fields, [
      "地区", "城市", "所在城市", "所在地", "location"
    ]));
    const location = /^(无|未填写|暂无)$/.test(rawLocation) ? "" : rawLocation;

    return {
      id: feishuText(getFeishuField(fields, ["自动编号", "ID", "编号"])) ||
        record.record_id || record.id || "feishu-" + name,
      name,
      type: role,
      role,
      avatar: avatarUrls[0] || Array.from(name)[0] || "✦",
      image: imageUrls[0] || "",
      images: imageUrls,
      location,
      status: feishuText(getFeishuField(fields, ["状态", "接单状态", "档期"])) || "待确认",
      style: feishuList(getFeishuField(fields, ["风格", "标签", "核心标签", "擅长风格", "style"])),
      price: formatFeishuPrice(getFeishuField(fields, ["价格", "起步价", "报价", "参考价"])),
      priceNote: feishuText(getFeishuField(fields, ["价格说明", "价格备注"])),
      contact: mapFeishuContact(fields)
    };
  }

  function normalizeArtist(artist) {
    if (!artist || typeof artist !== "object") {
      return null;
    }

    const name = toText(artist.name);
    if (!name) {
      return null;
    }

    const imageSources = [
      ...(Array.isArray(artist.image) ? artist.image : [artist.image]),
      ...(Array.isArray(artist.images) ? artist.images : [])
    ].map(toText).filter(Boolean);

    return {
      id: toText(artist.id),
      name,
      type: toText(artist.type),
      role: getRoleLabel(artist.role),
      avatar: toText(artist.avatar),
      image: imageSources[0] || "",
      images: Array.from(new Set(imageSources)),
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

    if (styleSwiper) {
      styleSwiper.destroy(true, true);
      styleSwiper = null;
    }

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
        renderCards({ animate: true });
      });

      const slide = document.createElement("div");
      slide.className = "swiper-slide";
      slide.append(button);
      elements.styleTrack.append(slide);
    });

    elements.styleFilter.hidden = styles.length === 0;
    syncStyleFilter();

    if (styles.length > 0) {
      initStyleSwiper();
    }
  }

  function collectStyles(artists) {
    const dynamicStyles = [];

    // 从飞书记录的当前所有创作者身上提取 styles。
    artists.forEach((artist) => {
      artist.styles.forEach((style) => {
        if (style !== ALL_STYLES && !dynamicStyles.includes(style)) {
          dynamicStyles.push(style);
        }
      });
    });

    // 基础风格 + 动态风格，再用 Set 去重。
    const mergedArray = [...baseStyles, ...dynamicStyles];
    return Array.from(new Set(mergedArray));
  }

  function getStyleMark(style) {
    const latin = style.match(/^[A-Za-z]+/);
    if (latin) {
      return latin[0].slice(0, 2).toUpperCase();
    }
    return Array.from(style)[0] || "·";
  }

  function syncStyleFilter() {
    const allActive = state.activeStyle === ALL_STYLES;
    elements.styleAllButton.classList.toggle("active", allActive);
    elements.styleAllButton.setAttribute("aria-pressed", String(allActive));

    elements.styleTrack.querySelectorAll(".style-chip").forEach((button) => {
      const isActive = button.dataset.style === state.activeStyle;
      button.classList.toggle("active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    });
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
    const hasStyle = state.activeStyle !== ALL_STYLES;
    elements.emptyTitle.textContent = hasStyle ? "暂无该风格创作者" : "暂无数据";
    const labels = [];

    if (state.activeRole !== ALL_ROLES) {
      labels.push(state.activeRole);
    }
    if (hasStyle) {
      labels.push(state.activeStyle);
    }

    if (labels.length === 0) {
      elements.emptyMessage.textContent = "图鉴正在筹备中，欢迎点击「免费入驻」成为第一位入驻者。";
      return;
    }

    elements.emptyMessage.textContent =
      "「" + labels.join(" · ") + "」暂时没有匹配的创作者，试试其他分类或点击「全部」。";
  }

  function initStyleSwiper() {
    if (typeof Swiper === "undefined") {
      elements.styleViewport.classList.add("style-filter__viewport--fallback");
      return;
    }

    elements.styleViewport.classList.remove("style-filter__viewport--fallback");
    styleSwiper = new Swiper(elements.styleViewport, {
      slidesPerView: "auto",
      spaceBetween: 15,
      freeMode: {
        enabled: true,
        momentum: true,
        momentumRatio: 0.6,
        momentumVelocityRatio: 0.6,
        sticky: false
      },
      mousewheel: {
        enabled: true,
        forceToAxis: false,
        releaseOnEdges: true,
        sensitivity: 1
      },
      grabCursor: true,
      watchOverflow: true,
      resistanceRatio: 0.65,
      breakpoints: {
        0: {
          spaceBetween: 7
        },
        680: {
          spaceBetween: 15
        }
      }
    });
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
      image.alt = artist.name + "的作品图片";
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

  function getAvatarSource(artist) {
    if (isImageSource(artist.avatar)) {
      return artist.avatar;
    }

    const candidates = [artist.image, ...(artist.images || [])];
    return candidates.find((value) => isImageSource(value)) || "";
  }

  function getContactNote(artist) {
    const type = artist.type;
    const categories = FILTER_CATEGORIES.slice(1);

    if (type) {
      const typeRole = categories.find((item) => type.includes(item));
      return CONTACT_NOTE_BY_ROLE[typeRole] || DEFAULT_CONTACT_NOTE;
    }

    const role = categories.find((item) => artist.role.includes(item));
    return CONTACT_NOTE_BY_ROLE[role] || DEFAULT_CONTACT_NOTE;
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
    elements.retryButton.disabled = false;
    elements.retryButton.textContent = "再试一次";
    elements.errorMessage.textContent = getErrorMessage(error);
  }

  function getErrorMessage(error) {
    if (error && error.message === "MISSING_FEISHU_ENDPOINT") {
      return "飞书数据接口尚未配置。请检查 feishu-config.js 中的 dataEndpoint。";
    }

    if (error && error.name === "AbortError") {
      return "数据加载超时，请稍后重试。";
    }

    if (error instanceof SyntaxError) {
      return "飞书数据快照不是有效 JSON，请稍后重试或查看 GitHub Actions 同步记录。";
    }

    if (error && /^HTTP \d+/.test(error.message)) {
      return "飞书数据快照读取失败（" + error.message + "）。请稍后重试，或查看 GitHub Actions 同步记录。";
    }

    return "无法读取飞书创作者数据，请稍后重试，或查看 GitHub Actions 同步记录。";
  }

  function openContact(artist, palette) {
    state.currentArtist = artist;
    const contact = artist.contact;
    const avatar = elements.dialogAvatar;
    const avatarImage = elements.dialogAvatarImage;
    const avatarFallback = elements.dialogAvatarFallback;

    PALETTES.forEach((item) => avatar.classList.remove("avatar--" + item.key));
    avatar.classList.add("avatar--" + palette.key);

    avatarImage.hidden = true;
    avatarImage.alt = "";
    avatarImage.onload = null;
    avatarImage.onerror = null;
    avatarImage.removeAttribute("src");
    avatarFallback.hidden = false;
    avatarFallback.textContent = getFallbackAvatar(artist.name);

    const avatarSource = getAvatarSource(artist);
    if (avatarSource) {
      avatarImage.alt = artist.name + "的头像";
      avatarImage.onload = () => {
        avatarImage.hidden = false;
        avatarFallback.hidden = true;
      };
      avatarImage.onerror = () => {
        avatarImage.hidden = true;
        avatarFallback.hidden = false;
        avatarImage.removeAttribute("src");
      };
      avatarImage.src = avatarSource;
    }

    elements.dialogName.textContent = artist.name;
    elements.dialogPlatform.textContent = contact.platform;
    elements.dialogRole.textContent = [artist.role, artist.location, artist.status]
      .filter(Boolean)
      .join(" · ");
    elements.dialogAccount.textContent = contact.account || "暂未公开联系方式";
    elements.dialogNote.textContent = getContactNote(artist);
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
