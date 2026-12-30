(() => {
  const STORAGE_KEY = "whisper-notes-v1";
  const elements = {
    list: document.querySelector("#notes-list"),
    empty: document.querySelector("#empty-state"),
    emptyTitle: document.querySelector("#empty-title"),
    emptyDescription: document.querySelector("#empty-description"),
    title: document.querySelector("#note-title"),
    content: document.querySelector("#note-content"),
    date: document.querySelector("#note-date"),
    wordCount: document.querySelector("#word-count"),
    allCount: document.querySelector("#all-count"),
    headingCount: document.querySelector("#heading-count"),
    heading: document.querySelector("#list-heading"),
    breadcrumb: document.querySelector("#breadcrumb-title"),
    search: document.querySelector("#search"),
    saveLabel: document.querySelector("#save-label"),
    favorite: document.querySelector("#favorite-button"),
    delete: document.querySelector("#delete-button"),
    record: document.querySelector("#record-button"),
    recordLabel: document.querySelector("#record-label"),
    recordIcon: document.querySelector("#record-icon"),
    recordStatus: document.querySelector("#recording-status"),
    recordIndicator: document.querySelector("#recording-indicator"),
    toast: document.querySelector("#toast"),
  };

  let notes = loadNotes();
  let activeId = notes[0]?.id ?? null;
  let filter = "all";
  let searchTerm = "";
  let sortNewestFirst = true;
  let recognition = null;
  let isRecording = false;
  let toastTimer;
  let saveTimer;

  function loadNotes() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(saved) ? saved.filter((note) =>
        note && typeof note.id === "string" && typeof note.title === "string" &&
        typeof note.content === "string" && typeof note.updatedAt === "number"
      ) : [];
    } catch (error) {
      console.error("Could not read saved notes.", error);
      return [];
    }
  }

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
      elements.saveLabel.textContent = "All changes saved";
    } catch (error) {
      console.error("Could not save notes.", error);
      elements.saveLabel.textContent = "Could not save changes";
      showToast("Notes could not be saved on this device.");
    }
  }

  function currentNote() {
    return notes.find((note) => note.id === activeId) ?? null;
  }

  function formatDate(timestamp, includeTime = false) {
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return "Just now";
    const today = new Date();
    if (!includeTime && date.toDateString() === today.toDateString()) return "Today";
    return new Intl.DateTimeFormat(undefined, includeTime
      ? { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }
      : { month: "short", day: "numeric" }).format(date);
  }

  function wordCount(text) {
    return text.trim() ? text.trim().split(/\s+/).length : 0;
  }

  function makeNote({ content = "", title = "", type = "Written" } = {}) {
    const now = Date.now();
    const note = { id: crypto.randomUUID(), title, content, type, favorite: false, createdAt: now, updatedAt: now };
    notes.unshift(note);
    activeId = note.id;
    persist();
    render();
    elements.title.focus();
    return note;
  }

  function filteredNotes() {
    return notes.filter((note) => {
      const matchesFilter = filter === "all" || note.favorite;
      const haystack = `${note.title} ${note.content}`.toLocaleLowerCase();
      return matchesFilter && haystack.includes(searchTerm.toLocaleLowerCase());
    }).sort((a, b) => sortNewestFirst ? b.updatedAt - a.updatedAt : a.updatedAt - b.updatedAt);
  }

  function renderList() {
    const visible = filteredNotes();
    elements.list.replaceChildren();
    visible.forEach((note) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = `note-card${note.id === activeId ? " is-selected" : ""}`;
      card.setAttribute("aria-label", `Open note: ${note.title || "Untitled note"}`);

      const top = document.createElement("div");
      top.className = "card-topline";
      const type = document.createElement("span");
      type.className = "card-type";
      type.innerHTML = `<span aria-hidden="true">${note.type === "Voice" ? "♫" : "✎"}</span>${note.type === "Voice" ? "VOICE NOTE" : "WRITTEN"}`;
      const date = document.createElement("span");
      date.textContent = formatDate(note.updatedAt);
      top.append(type, date);
      if (note.favorite) {
        const favorite = document.createElement("span");
        favorite.className = "card-favorite";
        favorite.textContent = "♥";
        favorite.setAttribute("aria-label", "Favorite");
        top.append(favorite);
      }

      const title = document.createElement("h3");
      title.textContent = note.title || "Untitled note";
      const content = document.createElement("p");
      content.textContent = note.content || "No text yet. Add a thought to this note.";
      const footer = document.createElement("div");
      footer.className = "card-footer";
      const wordLabel = document.createElement("span");
      wordLabel.textContent = `${wordCount(note.content)} words`;
      const updatedLabel = document.createElement("span");
      updatedLabel.textContent = `Edited ${formatDate(note.updatedAt, true)}`;
      footer.append(wordLabel, updatedLabel);
      card.append(top, title, content, footer);
      card.addEventListener("click", () => selectNote(note.id));
      elements.list.append(card);
    });

    elements.allCount.textContent = String(notes.length);
    elements.headingCount.textContent = String(visible.length);
    elements.heading.textContent = filter === "favorites" ? "Favorites" : "All notes";
    elements.heading.append(elements.headingCount);
    elements.breadcrumb.textContent = filter === "favorites" ? "Favorites" : "All notes";
    elements.empty.hidden = visible.length > 0;
    if (searchTerm) {
      elements.emptyTitle.textContent = "No notes found.";
      elements.emptyDescription.textContent = "Try a different search, or create a note to get started.";
      document.querySelector("#empty-create").hidden = true;
    } else {
      elements.emptyTitle.textContent = filter === "favorites" ? "Keep your favorite thoughts close." : "A little space for big thoughts.";
      elements.emptyDescription.textContent = filter === "favorites" ? "Mark any note as a favorite and it’ll find a home here." : "Start with a voice note or write down whatever’s on your mind.";
      document.querySelector("#empty-create").hidden = filter === "favorites";
    }
  }

  function renderEditor() {
    const note = currentNote();
    const disabled = !note;
    elements.title.disabled = disabled;
    elements.content.disabled = disabled;
    elements.delete.disabled = disabled;
    elements.favorite.disabled = disabled;
    elements.title.value = note?.title ?? "";
    elements.content.value = note?.content ?? "";
    elements.date.textContent = note ? formatDate(note.createdAt).toUpperCase() : "NEW NOTE";
    elements.wordCount.textContent = `${wordCount(note?.content ?? "")} words`;
    elements.favorite.textContent = note?.favorite ? "♥" : "♡";
    elements.favorite.classList.toggle("is-favorite", Boolean(note?.favorite));
    elements.favorite.setAttribute("aria-label", note?.favorite ? "Remove from favorites" : "Add to favorites");
    elements.saveLabel.textContent = note ? "All changes saved" : "Create a note to get started";
    renderList();
  }

  function render() {
    renderEditor();
  }

  function selectNote(id) {
    if (isRecording) stopRecording();
    activeId = id;
    render();
  }

  function updateActiveNote() {
    const note = currentNote();
    if (!note) return;
    note.title = elements.title.value.trim();
    note.content = elements.content.value;
    note.updatedAt = Date.now();
    elements.wordCount.textContent = `${wordCount(note.content)} words`;
    elements.saveLabel.textContent = "Saving…";
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      persist();
      renderList();
    }, 300);
  }

  function showToast(message) {
    elements.toast.textContent = message;
    elements.toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => elements.toast.classList.remove("is-visible"), 2500);
  }

  function setupSpeechRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return null;
    const instance = new SpeechRecognition();
    instance.continuous = true;
    instance.interimResults = true;
    instance.lang = navigator.language || "en-US";
    instance.onresult = (event) => {
      let finalText = "";
      let interimText = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalText += transcript;
        else interimText += transcript;
      }
      if (finalText) {
        const existing = elements.content.value.trimEnd();
        elements.content.value = `${existing}${existing ? " " : ""}${finalText.trim()}`;
        updateActiveNote();
      }
      elements.recordStatus.textContent = interimText ? `Listening: “${interimText.trim()}”` : "Listening to your thoughts…";
    };
    instance.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        stopRecording();
        showToast("Microphone access is blocked. Allow it in your browser settings.");
      } else if (event.error === "no-speech") {
        elements.recordStatus.textContent = "No speech heard yet — keep going.";
      } else if (event.error !== "aborted") {
        stopRecording();
        showToast(`Speech recognition error: ${event.error}.`);
      }
    };
    instance.onend = () => {
      if (isRecording) {
        try { instance.start(); } catch (error) {
          console.error("Could not resume speech recognition.", error);
          stopRecording();
        }
      }
    };
    return instance;
  }

  function startRecording() {
    if (!recognition) {
      recognition = setupSpeechRecognition();
      if (!recognition) {
        showToast("Voice capture is not supported here. Try Chrome or Edge, or type your note instead.");
        return;
      }
    }
    if (!currentNote() || currentNote().content || currentNote().title) makeNote({ type: "Voice" });
    currentNote().type = "Voice";
    try {
      recognition.start();
      isRecording = true;
      elements.record.classList.add("is-recording");
      elements.recordLabel.textContent = "Stop recording";
      elements.recordIcon.textContent = "■";
      elements.recordStatus.textContent = "Listening to your thoughts…";
      elements.recordIndicator.classList.add("is-recording");
      elements.content.placeholder = "Listening… your words will appear here.";
      elements.content.focus();
      renderList();
    } catch (error) {
      console.error("Could not start speech recognition.", error);
      showToast("Could not start recording. Check microphone permission and try again.");
    }
  }

  function stopRecording() {
    if (recognition && isRecording) recognition.stop();
    isRecording = false;
    elements.record.classList.remove("is-recording");
    elements.recordLabel.textContent = "Start recording";
    elements.recordIcon.textContent = "●";
    elements.recordStatus.textContent = "Ready when you are";
    elements.recordIndicator.classList.remove("is-recording");
    elements.content.placeholder = "Start writing, or just press record and let your thoughts flow…";
    if (currentNote()) {
      currentNote().updatedAt = Date.now();
      persist();
      renderList();
    }
  }

  function startNewNote() {
    if (isRecording) stopRecording();
    makeNote();
  }

  document.querySelector("#new-note").addEventListener("click", startNewNote);
  document.querySelector("#empty-create").addEventListener("click", startNewNote);
  document.querySelector("#record-button").addEventListener("click", () => isRecording ? stopRecording() : startRecording());
  elements.title.addEventListener("input", updateActiveNote);
  elements.content.addEventListener("input", updateActiveNote);
  elements.search.addEventListener("input", (event) => {
    searchTerm = event.target.value.trim();
    renderList();
  });
  document.querySelectorAll(".nav-item").forEach((item) => item.addEventListener("click", () => {
    filter = item.dataset.filter;
    document.querySelectorAll(".nav-item").forEach((navItem) => navItem.classList.toggle("is-active", navItem === item));
    renderList();
  }));
  elements.favorite.addEventListener("click", () => {
    const note = currentNote();
    if (!note) return;
    note.favorite = !note.favorite;
    note.updatedAt = Date.now();
    persist();
    render();
  });
  elements.delete.addEventListener("click", () => {
    const note = currentNote();
    if (!note) return;
    notes = notes.filter((item) => item.id !== note.id);
    activeId = notes[0]?.id ?? null;
    persist();
    render();
    showToast("Note deleted.");
  });
  document.querySelector("#sort-button").addEventListener("click", (event) => {
    sortNewestFirst = !sortNewestFirst;
    event.currentTarget.innerHTML = `<span>↕</span> ${sortNewestFirst ? "Recently edited" : "Oldest first"}`;
    renderList();
  });
  document.querySelector("#theme-toggle").addEventListener("click", () => {
    document.body.classList.toggle("dark");
    localStorage.setItem("whisper-theme", document.body.classList.contains("dark") ? "dark" : "light");
  });
  document.addEventListener("keydown", (event) => {
    const target = event.target;
    const isTyping = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      elements.search.focus();
    } else if (!isTyping && event.key.toLowerCase() === "n") {
      startNewNote();
    } else if (!isTyping && event.code === "Space") {
      event.preventDefault();
      isRecording ? stopRecording() : startRecording();
    } else if (event.key === "Escape" && isRecording) {
      stopRecording();
    }
  });

  try {
    if (localStorage.getItem("whisper-theme") === "dark") document.body.classList.add("dark");
  } catch (error) {
    console.error("Could not read display preferences.", error);
  }

  render();
})();
