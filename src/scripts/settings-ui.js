const translations = {
  en: {
    settingsTitle: "Settings",
    autoRotateName: "Auto Rotate",
    autoRotateDescription: "Rotate the divine model automatically",
    fullscreenName: "Fullscreen",
    fullscreenDescription: "View the divine experience in fullscreen",
    arPlacementName: "AR Placement",
    arPlacementDescription: "Place the divine murti in your space",
    resetViewName: "Reset View",
    resetViewDescription: "Reset the model and camera to the default view",
    resetViewLabel: "Reset View",
    settingsCloseLabel: "Close settings",
    languageLabel: "Switch language",
    languageTitle: "Switch Language",
    musicLabel: "Toggle Chanting",
    musicTitle: "Chanting",
    settingsLabel: "Open settings",
    settingsTitleBtn: "Settings",
    storyLabel: "Story",
    storyStopLabel: "Stop story",
    templeBell: "Temple Bell",
    fastBell: "Pooja Bell",
    shankh: "Shankh Sound",
    virtualDiya: "Offer Diya",
    flowerOffering: "Offer Flowers",
    loaderText: "Loading Divine Darshan...",
  },
  hi: {
    settingsTitle: "सेटिंग्स",
    autoRotateName: "स्वतः घुमाएं",
    autoRotateDescription: "दिव्य मूर्ति को स्वतः घुमाएं",
    fullscreenName: "पूर्ण स्क्रीन",
    fullscreenDescription: "दिव्य दर्शन को पूर्ण स्क्रीन में देखें",
    arPlacementName: "एआर दर्शन",
    arPlacementDescription: "अपने स्थान पर दिव्य मूर्ति स्थापित करें",
    resetViewName: "दृश्य रीसेट करें",
    resetViewDescription: "मूर्ति और कैमरे को डिफ़ॉल्ट स्थिति में लाएं",
    resetViewLabel: "दृश्य रीसेट करें",
    settingsCloseLabel: "सेटिंग्स बंद करें",
    languageLabel: "भाषा बदलें",
    languageTitle: "भाषा बदलें",
    musicLabel: "मंत्र चलाएं या रोकें",
    musicTitle: "मंत्र",
    settingsLabel: "सेटिंग्स खोलें",
    settingsTitleBtn: "सेटिंग्स",
    storyLabel: "कहानी सुनें",
    storyStopLabel: "कहानी रोकें",
    templeBell: "मंदिर की घंटी",
    fastBell: "पूजा घंटी",
    shankh: "शंख ध्वनि",
    virtualDiya: "दीया जलाएं",
    flowerOffering: "पुष्प अर्पित करें",
    loaderText: "दिव्य दर्शन लोड हो रहा है...",
  },
};

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function setLabel(id, ariaLabel, title) {
  const el = document.getElementById(id);
  if (!el) return;
  if (ariaLabel) el.setAttribute("aria-label", ariaLabel);
  if (title) el.setAttribute("title", title);
}

export function getCopy(lang) {
  return lang === "hi" ? translations.hi : translations.en;
}

export function updateSettingsLanguage(isStoryPlaying = false) {
  const lang = document.documentElement.lang === "hi" ? "hi" : "en";
  const t = getCopy(lang);

  setText("settingsTitle", t.settingsTitle);
  setText("autoRotateName", t.autoRotateName);
  setText("autoRotateDescription", t.autoRotateDescription);
  setText("fullscreenName", t.fullscreenName);
  setText("fullscreenDescription", t.fullscreenDescription);
  setText("arPlacementName", t.arPlacementName);
  setText("arPlacementDescription", t.arPlacementDescription);
  setText("resetViewName", t.resetViewName);
  setText("resetViewDescription", t.resetViewDescription);
  setText("modelLoaderText", t.loaderText);

  setLabel("resetViewButton", t.resetViewLabel, t.resetViewLabel);
  setLabel("settingsClose", t.settingsCloseLabel, t.settingsCloseLabel);
  setLabel("languageButton", t.languageLabel, t.languageTitle);
  setLabel("musicButton", t.musicLabel, t.musicTitle);
  setLabel("settingsButton", t.settingsLabel, t.settingsTitleBtn);

  const storyLabel = isStoryPlaying ? t.storyStopLabel : t.storyLabel;
  setLabel("storySpeechButton", storyLabel, storyLabel);

  setText("templeBellButtonText", t.templeBell);
  setLabel("templeBellButton", t.templeBell, t.templeBell);

  setText("fastBellButtonText", t.fastBell);
  setLabel("fastBellButton", t.fastBell, t.fastBell);

  setText("shankhButtonText", t.shankh);
  setLabel("shankhButton", t.shankh, t.shankh);

  setText("virtualDiyaButtonText", t.virtualDiya);
  setLabel("virtualDiyaButton", t.virtualDiya, t.virtualDiya);

  setText("flowerOfferingButtonText", t.flowerOffering);
  setLabel("flowerOfferingButton", t.flowerOffering, t.flowerOffering);
}
