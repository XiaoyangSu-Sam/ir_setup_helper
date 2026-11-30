// The workflow scrolls inside its viewport so the step rail and footer stay in reach.
if (window.parent !== window) {
  const send = (type, data) => window.parent.postMessage({ isStreamlitMessage: true, type, ...data }, location.origin);
  document.body.classList.add("embedded");
  let frameHeight;
  window.fitWorkbench = () => {
    const height = document.body.classList.contains("garage-page") ? 760 : Math.ceil(document.querySelector("#layout").getBoundingClientRect().height);
    if (height && height !== frameHeight) {
      frameHeight = height;
      send("streamlit:setFrameHeight", { height });
    }
  };
  window.publishWorkbench = value => send("streamlit:setComponentValue", {value, dataType: "json"});

  let mounted = false;
  window.addEventListener("message", event => {
    if (event.source === window.parent && event.origin === location.origin &&
        event.data?.type === "streamlit:render") {
      window.workbenchContext = event.data.args || {};
      garageSteps.configure(window.workbenchContext.season_profile);
      if (mounted) document.dispatchEvent(new Event("workbench-context"));
      mounted = true;
    }
  });
  send("streamlit:componentReady", { apiVersion: 1 });
  send("streamlit:setFrameHeight", { height: 760 });
  new ResizeObserver(window.fitWorkbench).observe(document.querySelector("#layout"));
}
