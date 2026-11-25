/* Blog post helpers: "Copy link" button. */
document.querySelectorAll("[data-copy]").forEach(b => b.addEventListener("click", () => {
  const url = document.querySelector('link[rel="canonical"]')?.href || location.href;
  const done = () => { b.textContent = "Link copied"; setTimeout(() => { b.textContent = "Copy link"; }, 2000); };
  if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, () => { b.textContent = url; });
  else b.textContent = url;
}));
