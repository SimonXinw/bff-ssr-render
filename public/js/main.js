const initNav = () => {
  const toggle = document.querySelector("[data-nav-toggle]");
  const nav = document.querySelector("[data-nav]");

  if (!toggle || !nav) {
    return;
  }

  toggle.addEventListener("click", () => {
    const isOpen = nav.classList.toggle("is_open");
    toggle.setAttribute("aria-expanded", String(isOpen));
  });
};

document.addEventListener("DOMContentLoaded", initNav);
