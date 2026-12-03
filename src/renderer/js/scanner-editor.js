export function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }

export function fitImageSize(width, height, maxWidth = 540, maxHeight = 720) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new Error('Image dimensions are invalid.');
  }
  const scale = Math.min(maxWidth / width, maxHeight / height, 1);
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

export function normalizeCropRect(rect, imageWidth, imageHeight) {
  const x = clamp(Math.round(Number(rect.x) || 0), 0, imageWidth - 1);
  const y = clamp(Math.round(Number(rect.y) || 0), 0, imageHeight - 1);
  const width = clamp(Math.round(Number(rect.width) || imageWidth), 1, imageWidth - x);
  const height = clamp(Math.round(Number(rect.height) || imageHeight), 1, imageHeight - y);
  return { x, y, width, height };
}

export function initScannerEditor({ onInsert, onStatus = () => {} }) {
  const $ = id => document.getElementById(id);
  const dialog = $('scannerDialog');
  const video = $('scannerVideo');
  const canvas = $('scannerCanvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const fileInput = $('scannerFile');
  let stream = null;
  let sourceBitmap = null;
  let rotation = 0;
  let brightness = 0;
  let contrast = 0;
  let grayscale = false;
  let threshold = false;

  function stopCamera() {
    if (stream) stream.getTracks().forEach(track => track.stop());
    stream = null;
    video.srcObject = null;
    $('cameraStart').disabled = false;
    $('cameraCapture').disabled = true;
  }

  function close() {
    stopCamera();
    dialog.close();
  }

  function drawPreview() {
    if (!sourceBitmap) return;
    const rotated = Math.abs(rotation % 180) === 90;
    const baseWidth = rotated ? sourceBitmap.height : sourceBitmap.width;
    const baseHeight = rotated ? sourceBitmap.width : sourceBitmap.height;
    const scale = Math.min(1100 / baseWidth, 760 / baseHeight, 1);
    const width = Math.max(1, Math.round(baseWidth * scale));
    const height = Math.max(1, Math.round(baseHeight * scale));
    canvas.width = width;
    canvas.height = height;
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.rotate(rotation * Math.PI / 180);
    ctx.drawImage(sourceBitmap, -sourceBitmap.width * scale / 2, -sourceBitmap.height * scale / 2, sourceBitmap.width * scale, sourceBitmap.height * scale);
    ctx.restore();
    const image = ctx.getImageData(0, 0, width, height);
    const factor = (259 * (contrast + 255)) / (255 * (259 - contrast));
    for (let i = 0; i < image.data.length; i += 4) {
      let r = clamp(factor * (image.data[i] - 128) + 128 + brightness * 2.55, 0, 255);
      let g = clamp(factor * (image.data[i + 1] - 128) + 128 + brightness * 2.55, 0, 255);
      let b = clamp(factor * (image.data[i + 2] - 128) + 128 + brightness * 2.55, 0, 255);
      if (grayscale || threshold) r = g = b = .299 * r + .587 * g + .114 * b;
      if (threshold) r = g = b = r > 170 ? 255 : 0;
      image.data[i] = r; image.data[i + 1] = g; image.data[i + 2] = b;
    }
    ctx.putImageData(image, 0, 0);
    $('scannerPreviewEmpty').hidden = true;
    canvas.hidden = false;
    $('scannerSave').disabled = false;
    $('scannerDimensions').textContent = sourceBitmap.width + ' × ' + sourceBitmap.height + ' px';
  }

  async function loadBlob(blob) {
    if (!blob || !/^image\/(png|jpeg|webp)$/i.test(blob.type)) throw new Error('Choose a PNG, JPEG or WebP image.');
    if (blob.size > 25 * 1024 * 1024) throw new Error('Image must be smaller than 25 MB.');
    if (sourceBitmap) sourceBitmap.close();
    sourceBitmap = await createImageBitmap(blob);
    rotation = 0; brightness = 0; contrast = 0; grayscale = false; threshold = false;
    $('scannerBrightness').value = '0';
    $('scannerContrast').value = '0';
    $('scannerGray').checked = false;
    $('scannerBw').checked = false;
    drawPreview();
  }

  async function startCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
      onStatus('Camera access is unavailable. Choose an image file instead.');
      return;
    }
    try {
      stopCamera();
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
      video.srcObject = stream;
      await video.play();
      $('cameraStart').disabled = true;
      $('cameraCapture').disabled = false;
    } catch (error) {
      stopCamera();
      onStatus(error.name === 'NotAllowedError' ? 'Camera permission was denied. Allow camera access in Windows settings and try again.' : 'Could not start the camera: ' + error.message);
    }
  }

  async function capture() {
    if (!video.videoWidth || !video.videoHeight) return;
    const shot = document.createElement('canvas');
    shot.width = video.videoWidth; shot.height = video.videoHeight;
    shot.getContext('2d').drawImage(video, 0, 0);
    const blob = await new Promise(resolve => shot.toBlob(resolve, 'image/jpeg', .94));
    if (blob) await loadBlob(blob);
    stopCamera();
  }

  async function save() {
    if (!sourceBitmap) return;
    const crop = normalizeCropRect({
      x: $('scannerCropX').value, y: $('scannerCropY').value,
      width: $('scannerCropW').value, height: $('scannerCropH').value
    }, canvas.width, canvas.height);
    const output = document.createElement('canvas');
    output.width = crop.width; output.height = crop.height;
    output.getContext('2d').drawImage(canvas, crop.x, crop.y, crop.width, crop.height, 0, 0, crop.width, crop.height);
    const blob = await new Promise(resolve => output.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Could not prepare the scanned image.');
    await onInsert(blob);
    close();
  }

  $('cameraStart').addEventListener('click', startCamera);
  $('cameraCapture').addEventListener('click', capture);
  $('scannerChoose').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    try { await loadBlob(file); } catch (error) { onStatus(error.message); }
    fileInput.value = '';
  });
  $('scannerRotate').addEventListener('click', () => { rotation = (rotation + 90) % 360; drawPreview(); });
  $('scannerBrightness').addEventListener('input', event => { brightness = Number(event.target.value); drawPreview(); });
  $('scannerContrast').addEventListener('input', event => { contrast = Number(event.target.value); drawPreview(); });
  $('scannerGray').addEventListener('change', event => { grayscale = event.target.checked; if (grayscale) { threshold = false; $('scannerBw').checked = false; } drawPreview(); });
  $('scannerBw').addEventListener('change', event => { threshold = event.target.checked; if (threshold) { grayscale = false; $('scannerGray').checked = false; } drawPreview(); });
  $('scannerSave').addEventListener('click', async () => {
    try { await save(); } catch (error) { onStatus(error.message); }
  });
  $('scannerClose').addEventListener('click', close);
  dialog.addEventListener('close', stopCamera);
  return {
    open() {
      rotation = 0;
      dialog.showModal();
      $('scannerSave').disabled = !sourceBitmap;
    },
    close
  };
}
