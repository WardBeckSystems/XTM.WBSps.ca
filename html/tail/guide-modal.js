  // In-App Guide Modal Controller
  var guideModal = document.getElementById("guideModal");
  var buttonCloseGuide = document.getElementById("btnCloseGuideModal");
  var guideIframe = document.getElementById("guideModalIframe");
  var guideTitle = document.getElementById("guideModalTitleText");
  var guideExternalLink = document.getElementById("guideModalExternalLink");
  var guideTabs = document.querySelectorAll(".guide-tab-btn");

  function openGuideInModal(url, title) {
    if (!guideModal || !guideIframe) return;
    guideIframe.src = url;
    if (guideTitle && title) guideTitle.innerHTML = title;
    if (guideExternalLink) guideExternalLink.href = url;

    guideTabs.forEach(function(tab) {
      var isMatch = tab.getAttribute("data-url") === url;
      tab.style.background = isMatch ? "#22c55e" : "transparent";
      tab.style.color = isMatch ? "#000" : "#94a3b8";
    });

    guideModal.style.display = "flex";
  }

  guideTabs.forEach(function(tab) {
    tab.addEventListener("click", function(event) {
      event.stopPropagation();
      var url = tab.getAttribute("data-url");
      var title = tab.getAttribute("data-title");
      openGuideInModal(url, title);
    });
  });

  if (buttonCloseGuide && guideModal) {
    buttonCloseGuide.addEventListener("click", function() {
      guideModal.style.display = "none";
      guideIframe.src = "about:blank";
    });
    guideModal.addEventListener("click", function(event) {
      if (event.target === guideModal) {
        guideModal.style.display = "none";
        guideIframe.src = "about:blank";
      }
    });
  }
