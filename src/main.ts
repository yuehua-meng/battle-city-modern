namespace BC {
  const paths: Record<string, string> = {
    tank: '<path fill="currentColor" stroke="none" d="M2 13h3l2-5h6l3 3h6v2h-7l2 2H3zm0 3h18l-2 4H5z"/><path stroke="#23301c" d="M6 18h9"/>',
    brand:
      '<path fill="currentColor" stroke="none" d="M0 14h4l3-6h7l3 3h8v3h-9l2 1H1zm1 2h21l-4 5H5z"/><path d="M8 6h6" />',
    unit: '<path fill="currentColor" stroke="none" d="M10 1h4v6h3v3h2V7h3v15h-4v-2H6v2H2V7h3v3h2V7h3z"/><path d="M9 12h6v5H9z" stroke="#242c23" stroke-width="1.5"/>',
    heart: '<path fill="currentColor" stroke="none" d="M12 21 3 12C-3 4 7-1 12 6c5-7 15-2 9 6z"/>',
    focus: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/><path d="M12 7v10m-5-5h10"/>',
    layers: '<path d="m3 9 9-5 9 5-9 5zm0 5 9 5 9-5"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    pulse: '<path d="M2 13h5l3-8 4 15 3-8h5"/>',
    radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="m12 12 7-7"/>',
    target:
      '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4"/>',
    trophy: '<path d="M7 3h10v6a5 5 0 0 1-10 0zm0 2H3v3a4 4 0 0 0 5 4m9-7h4v3a4 4 0 0 1-5 4m-4 2v5m-4 2h8"/>',
    play: '<path fill="currentColor" stroke="none" d="m5 3 15 9-15 9z"/>',
    pause: '<path stroke-width="3.2" d="M8 5v14m8-14v14"/>',
    sound: '<path d="M3 9h4l5-4v14l-5-4H3zm12-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
    silent: '<path d="M3 9h4l5-4v14l-5-4H3zm13 0 6 6m0-6-6 6"/>',
    restart: '<path d="M4 10a8 8 0 1 1 1 8M4 4v6h6"/>',
    keyboard:
      '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M5 9h1m3 0h1m3 0h1m3 0h1M5 12h1m3 0h1m3 0h1m3 0h1M7 16h10"/>',
  };
  function icon(name: string) {
    return (
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">' +
      paths[name] +
      "</svg>"
    );
  }
  document.addEventListener("DOMContentLoaded", initialize);
  function initialize() {
    document
      .querySelectorAll<HTMLElement>("[data-icon]")
      .forEach((el) => (el.innerHTML = icon(el.dataset.icon!)));
    function el<T extends HTMLElement = HTMLElement>(id: string) {
      return document.getElementById(id) as T;
    }
    function readBest() {
      try {
        const n = Number(localStorage.getItem("armor-arcade.best"));
        return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
      } catch {
        return 0;
      }
    }
    const audio = new Synth(),
      game = new Engine(audio),
      view = new Renderer(el<HTMLCanvasElement>("battle"), el<HTMLCanvasElement>("radar"));
    const sector = el<HTMLSelectElement>("sector"),
      manual = el<HTMLDialogElement>("manual"),
      overlay = el("overlay");
    const pauseButton = el<HTMLButtonElement>("pause"),
      muteButton = el<HTMLButtonElement>("mute");
    const languageButton = el<HTMLButtonElement>("language");
    const translatePage = bindStaticTranslations(document);
    function refreshLanguage() {
      translatePage();
      languageButton.textContent = tr("English", "中文");
      languageButton.lang = tr("en", "zh-CN");
      Array.from(sector.options).forEach((option, index) => {
        option.textContent = String(index + 1).padStart(2, "0") + "　" + tr(...sectors[index]);
      });
      syncMute();
      sync(true);
    }
    languageButton.onclick = () => {
      chooseLanguage(language === "en" ? "zh-CN" : "en");
      refreshLanguage();
    };
    const keys = new Map<string, Dir>(),
      held = new Set<string>();
    let touchDir: Dir | null = null,
      touchFire = false,
      stickPointer: number | null = null,
      firePointer: number | null = null;
    const directions: Record<string, Dir> = {
      ArrowUp: 0,
      KeyW: 0,
      ArrowRight: 1,
      KeyD: 1,
      ArrowDown: 2,
      KeyS: 2,
      ArrowLeft: 3,
      KeyA: 3,
    };
    let best = readBest(),
      hudKey = "",
      screenKey = "",
      last = performance.now(),
      acc = 0,
      sceneTime = 0,
      resumeGuide = false,
      lastDpr = devicePixelRatio;
    function clearInput() {
      keys.clear();
      held.clear();
      touchDir = null;
      touchFire = false;
      stickPointer = firePointer = null;
      el("stick").firstElementChild!.removeAttribute("style");
    }
    function clockReset() {
      acc = 0;
      last = performance.now();
      clearInput();
    }
    function start() {
      audio.unlock();
      game.start();
      clockReset();
      sync();
    }
    function restart() {
      audio.unlock();
      game.load(game.level);
      start();
    }
    function togglePause() {
      if (manual.open) return;
      audio.unlock();
      game.pause();
      clockReset();
      sync();
    }
    function toggleMute() {
      audio.unlock();
      audio.toggle();
      syncMute();
    }
    function syncMute() {
      muteButton.innerHTML = "<i>" + icon(audio.muted ? "silent" : "sound") + "</i>";
      muteButton.setAttribute("aria-pressed", String(audio.muted));
      const label = audio.muted ? tr("开启声音", "Unmute") : tr("静音", "Mute");
      muteButton.setAttribute("aria-label", label);
      muteButton.title = label + " (M)";
    }
    function act() {
      if (manual.open) return;
      audio.unlock();
      switch (game.mode) {
        case "ready":
          start();
          break;
        case "paused":
          togglePause();
          break;
        case "lost":
          restart();
          break;
        case "won":
          game.load(0);
          start();
          break;
        case "cleared":
          game.advance();
          clockReset();
          sync();
          break;
      }
    }
    function sync(refreshText = false) {
      if (game.score > best) {
        best = game.score;
        try {
          localStorage.setItem("armor-arcade.best", String(best));
        } catch {}
      }
      const shield = Math.ceil(game.shield),
        key = [game.score, best, game.lives, game.player.hp, game.baseHp, game.power, game.remaining, game.total, shield, game.level].join(
          "/",
        );
      if (refreshText || key !== hudKey) {
        const score = (v: number) => String(v).padStart(6, "0");
        el("score").textContent = score(game.score);
        el("best").textContent = score(best);
        el("enemyCount").textContent = String(game.remaining).padStart(2, "0");
        el("enemies").innerHTML = Array.from(
          { length: game.total },
          (_, i) => '<span class="' + (i < game.remaining ? "" : "dead") + '">' + icon("unit") + "</span>",
        ).join("");
        el("lives").innerHTML = Array.from(
          { length: 3 },
          (_, i) => '<span class="' + (i < game.lives ? "" : "dead") + '">' + icon("heart") + "</span>",
        ).join("");
        el("lives").setAttribute("aria-label", tr(game.lives + " 条生命", "Lives: " + game.lives));
        el("baseHealth").textContent = Math.round(100 * game.baseHp / BASE_MAX_HP) + "%";
        el("armorHealth").textContent = game.player.hp + "/" + PLAYER_MAX_HP;
        el("power").textContent = "LV." + game.power;
        el("bars").innerHTML = [1, 2, 3]
          .map((i) => '<i class="' + (i <= game.power ? "lit" : "") + '"></i>')
          .join("");
        el("shield").textContent = shield ? tr("生效", "Active") + " · " + shield + "s" : tr("待机", "Standby");
        sector.value = String(game.level);
        el("zoneCode").textContent = "SEC-0" + (game.level + 1);
        el("zoneName").textContent = tr(...sectors[game.level]);
        hudKey = key;
      }
      const screen = [game.mode, game.level, game.failedBase].join("/");
      if (screen === screenKey && !refreshText) return;
      if (screen !== screenKey) clearInput();
      screenKey = screen;
      overlay.hidden = game.mode === "playing";
      pauseButton.disabled = !(game.mode === "playing" || game.mode === "paused");
      pauseButton.innerHTML = "<i>" + icon(game.mode === "paused" ? "play" : "pause") + "</i>";
      pauseButton.setAttribute("aria-label", game.mode === "paused" ? tr("继续游戏", "Resume") : tr("暂停", "Pause"));
      pauseButton.title = tr("暂停 / 继续 (P)", "Pause / resume (P)");
      if (overlay.hidden) return;
      const screens: Record<Exclude<Mode, "playing">, string[]> = {
        ready: ["MISSION STANDBY", tr("准备部署", "Ready to deploy"), tr("守住核心基地，歼灭所有敌方坦克。", "Defend the base and destroy all enemy tanks."), tr("开始行动", "Start mission")],
        paused: ["MISSION PAUSED", tr("行动暂停", "Paused"), tr("战场已暂停，准备好后即可继续。", "Resume when you’re ready."), tr("继续行动", "Resume mission")],
        cleared: [
          "SECTOR CLEARED",
          tr("战区肃清", "Sector secured"),
          tr("即将进入下一战区", "Next sector") + " · " + (sectors[game.level + 1] ? tr(...sectors[game.level + 1]) : ""),
          tr("立即进入", "Advance now"),
        ],
        lost: [
          "MISSION FAILED",
          tr("任务失败", "Defeat"),
          (game.failedBase ? tr("核心基地已被摧毁。", "Your base was destroyed.") : tr("玩家坦克已耗尽。", "You have no tanks left.")) + tr(" 得分 ", " Score: ") + game.score,
          tr("重新部署", "Redeploy"),
        ],
        won: ["MISSION COMPLETE", tr("全线告捷", "Victory"), tr("三个战区均已肃清。最终得分 ", "All three sectors secured. Final score: ") + game.score, tr("再次出击", "Play again")],
      };
      const info = screens[game.mode as Exclude<Mode, "playing">];
      ["overline", "overlayTitle", "overlayText", "actionText"].forEach(
        (id, i) => (el(id).textContent = info[i]),
      );
    }
    function openGuide() {
      if (manual.open) return;
      resumeGuide = game.mode === "playing";
      if (resumeGuide) game.pause();
      clockReset();
      sync();
      manual.showModal();
    }
    el("gameTab").onclick = () => {
      if (manual.open) manual.close();
      el("field").scrollIntoView({ block: "nearest" });
    };
    el("guideTab").onclick = openGuide;
    el("closeGuide").onclick = () => manual.close();
    manual.addEventListener("click", (e) => {
      if (e.target === manual) {
        const b = manual.getBoundingClientRect();
        if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
          manual.close();
      }
    });
    manual.addEventListener("close", () => {
      if (resumeGuide && game.mode === "paused" && !document.hidden) game.pause();
      resumeGuide = false;
      clockReset();
      sync();
    });
    el("action").onclick = act;
    pauseButton.onclick = togglePause;
    muteButton.onclick = toggleMute;
    el("restart").onclick = restart;
    sector.onchange = () => {
      game.load(Number(sector.value));
      clockReset();
      sync();
      sector.blur();
    };
    window.addEventListener("keydown", (e) => {
      if (manual.open || e.altKey || e.ctrlKey || e.metaKey || e.target === sector) return;
      if (e.code === "Enter" && e.target instanceof HTMLButtonElement) return;
      if (e.code === "Space" && game.mode !== "playing" && e.target instanceof HTMLButtonElement) return;
      if (!(e.code in directions) && !["Space", "KeyP", "Escape", "KeyR", "KeyM", "Enter"].includes(e.code))
        return;
      e.preventDefault();
      if (e.repeat) return;
      if (e.code === "KeyP" || e.code === "Escape") togglePause();
      else if (e.code === "KeyR") restart();
      else if (e.code === "KeyM") toggleMute();
      else if (e.code === "Enter") act();
      else if (game.mode === "playing") {
        held.add(e.code);
        if (e.code in directions) keys.set(e.code, directions[e.code]);
      }
    });
    window.addEventListener("keyup", (e) => {
      keys.delete(e.code);
      held.delete(e.code);
    });
    const stick = el("stick"),
      fire = el("fire");
    function aim(e: PointerEvent) {
      const b = stick.getBoundingClientRect(),
        x = e.clientX - b.left - b.width / 2,
        y = e.clientY - b.top - b.height / 2,
        len = Math.hypot(x, y),
        n = Math.max(1, len / 19);
      touchDir = len < 6 ? null : Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : y > 0 ? 2 : 0;
      (stick.firstElementChild as HTMLElement).style.transform = "translate(" + x / n + "px," + y / n + "px)";
    }
    stick.onpointerdown = (e) => {
      if (stickPointer !== null) return;
      stickPointer = e.pointerId;
      stick.setPointerCapture(e.pointerId);
      aim(e);
    };
    stick.onpointermove = (e) => {
      if (e.pointerId === stickPointer) aim(e);
    };
    stick.onlostpointercapture = () => {
      stickPointer = null;
      touchDir = null;
      stick.firstElementChild!.removeAttribute("style");
    };
    fire.onpointerdown = (e) => {
      if (firePointer !== null) return;
      firePointer = e.pointerId;
      fire.setPointerCapture(e.pointerId);
      touchFire = true;
    };
    fire.onlostpointercapture = () => {
      firePointer = null;
      touchFire = false;
    };
    function away() {
      if (game.mode === "playing") game.pause();
      clockReset();
      sync();
    }
    window.addEventListener("blur", away);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) away();
      else clockReset();
    });
    new ResizeObserver(() => view.resize()).observe(el("field"));
    window.addEventListener("resize", () => view.resize());
    function frame(now: number) {
      if (lastDpr !== devicePixelRatio) {
        lastDpr = devicePixelRatio;
        view.resize();
      }
      const delta = clamp((now - last) / 1000, 0, 0.1);
      last = now;
      if (!document.hidden && !manual.open) {
        if (game.mode === "playing" || game.mode === "ready") sceneTime += delta;
        if (game.mode === "playing" || game.mode === "cleared") {
          acc += delta;
          const dir = Array.from(keys.values()).pop() ?? null,
            controls = { dir: touchDir ?? dir, fire: touchFire || held.has("Space") };
          while (acc >= 1 / 60) {
            game.step(1 / 60, controls);
            acc -= 1 / 60;
          }
        } else {
          acc = 0;
          if (game.mode === "lost" || game.mode === "won") game.fx.step(delta);
        }
      }
      sync();
      view.render(game, sceneTime);
      requestAnimationFrame(frame);
    }
    view.resize();
    restoreLanguage();
    refreshLanguage();
    view.render(game, 0);
    requestAnimationFrame(frame);
  }
}
