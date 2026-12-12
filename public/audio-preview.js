const previews = document.querySelectorAll('.sound-card audio');

for (const preview of previews) {
  preview.addEventListener('play', () => {
    for (const other of previews) {
      if (other !== preview && !other.paused) other.pause();
    }
  });
}
