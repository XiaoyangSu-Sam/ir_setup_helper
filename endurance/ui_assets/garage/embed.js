// Fit the interactive workbench to its Streamlit iframe. The same assets can open on their own.
if (window.parent !== window) {
  const send = (type, data) => window.parent.postMessage({ isStreamlitMessage: true, type, ...data }, location.origin);
  const workbench = document.getElementById("gt-swatch");
  let lastHeight = 0;
  const fit = () => {
    const height = Math.ceil(document.body.getBoundingClientRect().height);
    if (height && height !== lastHeight) {
      lastHeight = height;
      send("streamlit:setFrameHeight", { height });
    }
  };

  send("streamlit:componentReady", { apiVersion: 1 });
  new ResizeObserver(fit).observe(workbench);
  fit();
}
