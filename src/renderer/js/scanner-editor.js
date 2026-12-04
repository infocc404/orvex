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
    video.hidden = true;
    $('cameraStart').disabled = false;
    $('cameraCapture').disabled = true;
  }

  function close() {
    stopCamera();
    if (sourceBitmap) sourceBitmap.close();
    sourceBitmap = null;
    canvas.width = 0; canvas.height = 0; canvas.hidden = true;
    $('scannerPreviewEmpty').hidden = false;
    $('scannerSave').disabled = true;
    if (dialog.open) dialog.close();
  }

  function renderProcessedCanvas(maxDimension = 0) {
    if (!sourceBitmap) return null;
    const rotated = Math.abs(rotation % 180) === 90;
    const baseWidth = rotated ? sourceBitmap.height : sourceBitmap.width;
    const baseHeight = rotated ? sourceBitmap.width : sourceBitmap.height;
    const scale = maxDimension ? Math.min(maxDimension / baseWidth, maxDimension / baseHeight, 1) : 1;
    const output = document.createElement('canvas');
    output.width = Math.max(1, Math.round(baseWidth * scale));
    output.height = Math.max(1, Math.round(baseHeight * scale));
    const outputContext = output.getContext('2d', { willReadFrequently: true });
    outputContext.save();
    outputContext.translate(output.width / 2, output.height / 2);
    outputContext.rotate(rotation * Math.PI / 180);
    outputContext.drawImage(sourceBitmap, -sourceBitmap.width * scale / 2, -sourceBitmap.height * scale / 2, sourceBitmap.width * scale, sourceBitmap.height * scale);
    outputContext.restore();
    const pixels = outputContext.getImageData(0, 0, output.width, output.height);
    const factor = (259 * (contrast + 255)) / (255 * (259 - contrast));
    for (let i = 0; i < pixels.data.length; i += 4) {
      let r = clamp(factor * (pixels.data[i] - 128) + 128 + brightness * 2.55, 0, 255);
      let g = clamp(factor * (pixels.data[i + 1] - 128) + 128 + brightness * 2.55, 0, 255);
      let b = clamp(factor * (pixels.data[i + 2] - 128) + 128 + brightness * 2.55, 0, 255);
      if (grayscale || threshold) r = g = b = .299 * r + .587 * g + .114 * b;
      if (threshold) r = g = b = r > 170 ? 255 : 0;
      pixels.data[i] = r; pixels.data[i + 1] = g; pixels.data[i + 2] = b;
    }
    outputContext.putImageData(pixels, 0, 0);
    return output;
  }

  function drawPreview() {
    if (!sourceBitmap) return;
    const preview = renderProcessedCanvas(1100);
    canvas.width = preview.width; canvas.height = preview.height;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(preview, 0, 0);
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
    $('scannerCropX').value = '0'; $('scannerCropY').value = '0';
    $('scannerCropW').value = String(sourceBitmap.width);
    $('scannerCropH').value = String(sourceBitmap.height);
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
      video.hidden = false;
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
    const processed = renderProcessedCanvas();
    const crop = normalizeCropRect({
      x: $('scannerCropX').value, y: $('scannerCropY').value,
      width: $('scannerCropW').value, height: $('scannerCropH').value
    }, processed.width, processed.height);
    const output = document.createElement('canvas');
    output.width = crop.width; output.height = crop.height;
    output.getContext('2d').drawImage(processed, crop.x, crop.y, crop.width, crop.height, 0, 0, crop.width, crop.height);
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
  $('scannerRotate').addEventListener('click', () => {
    rotation = (rotation + 90) % 360;
    const rotated = Math.abs(rotation % 180) === 90;
    $('scannerCropX').value = '0'; $('scannerCropY').value = '0';
    $('scannerCropW').value = String(rotated ? sourceBitmap.height : sourceBitmap.width);
    $('scannerCropH').value = String(rotated ? sourceBitmap.width : sourceBitmap.height);
    drawPreview();
  });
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
