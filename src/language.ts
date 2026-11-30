namespace BC {
  export type Language = "zh-CN" | "en";
  export type Bilingual = readonly [chinese: string, english: string];
  export let language: Language = "zh-CN";
  const preferenceKey = "armor-arcade.language";

  export function restoreLanguage() {
    try {
      language = localStorage.getItem(preferenceKey) === "en" ? "en" : "zh-CN";
    } catch {
      language = "zh-CN";
    }
  }

  export function chooseLanguage(next: Language) {
    language = next;
    try {
      localStorage.setItem(preferenceKey, next);
    } catch {
      // The selection still works for this visit when storage is unavailable.
    }
  }

  export function tr(chinese: string, english: string): string {
    return language === "en" ? english : chinese;
  }

  // Keep the original Chinese markup as the default and fallback copy.
  export function bindStaticTranslations(root: Document) {
    const updates: (() => void)[] = [];
    const nodes = root.querySelectorAll<HTMLElement>("[data-en], [data-en-label], [data-en-title]");
    for (const node of Array.from(nodes)) {
      if (node.dataset.en !== undefined) {
        const chinese = node.textContent || "";
        const english = node.dataset.en;
        updates.push(() => { node.textContent = tr(chinese, english); });
      }
      for (const [dataKey, attribute] of [["enLabel", "aria-label"], ["enTitle", "title"]] as const) {
        const english = node.dataset[dataKey];
        if (english === undefined) continue;
        const chinese = node.getAttribute(attribute) || "";
        updates.push(() => node.setAttribute(attribute, tr(chinese, english)));
      }
    }
    return () => {
      root.documentElement.lang = language;
      updates.forEach(update => update());
    };
  }
}
