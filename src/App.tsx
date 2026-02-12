import React, { useState, useCallback, useRef, useEffect } from 'react';
import { useDropzone } from 'react-dropzone';
import ReactCrop, { type Crop, type PixelCrop, centerCrop, makeAspectCrop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { Download, Upload, Image as ImageIcon, CheckCircle, Smartphone, Laptop, Monitor } from 'lucide-react';

// Platform configurations
const PLATFORMS = [
  { name: 'Instagram Post', width: 1080, height: 1080, aspect: 1, id: 'ig-post', icon: <Smartphone className="w-4 h-4" /> },
  { name: 'Instagram Story', width: 1080, height: 1920, aspect: 9/16, id: 'ig-story', icon: <Smartphone className="w-4 h-4" /> },
  { name: 'Twitter Header', width: 1500, height: 500, aspect: 3, id: 'tw-header', icon: <Laptop className="w-4 h-4" /> },
  { name: 'Twitter Post', width: 1200, height: 675, aspect: 16/9, id: 'tw-post', icon: <Laptop className="w-4 h-4" /> },
  { name: 'LinkedIn Post', width: 1200, height: 627, aspect: 1.91, id: 'li-post', icon: <Monitor className="w-4 h-4" /> },
  { name: 'YouTube Thumbnail', width: 1280, height: 720, aspect: 16/9, id: 'yt-thumb', icon: <Monitor className="w-4 h-4" /> },
];

function centerAspectCrop(mediaWidth: number, mediaHeight: number, aspect: number) {
  return centerCrop(
    makeAspectCrop({ unit: '%', width: 90 }, aspect, mediaWidth, mediaHeight),
    mediaWidth,
    mediaHeight
  );
}

// Helper: Canvas Preview
async function canvasPreview(
  image: HTMLImageElement,
  canvas: HTMLCanvasElement,
  crop: PixelCrop,
  scale = 1,
  rotate = 0,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const scaleX = image.naturalWidth / image.width;
  const scaleY = image.naturalHeight / image.height;
  const pixelRatio = window.devicePixelRatio;

  canvas.width = Math.floor(crop.width * scaleX * pixelRatio);
  canvas.height = Math.floor(crop.height * scaleY * pixelRatio);

  ctx.scale(pixelRatio, pixelRatio);
  ctx.imageSmoothingQuality = 'high';

  const cropX = crop.x * scaleX;
  const cropY = crop.y * scaleY;

  const rotateRads = rotate * Math.PI / 180;
  const centerX = image.naturalWidth / 2;
  const centerY = image.naturalHeight / 2;

  ctx.save();
  ctx.translate(-cropX, -cropY);
  ctx.translate(centerX, centerY);
  ctx.rotate(rotateRads);
  ctx.scale(scale, scale);
  ctx.translate(-centerX, -centerY);
  ctx.drawImage(
    image,
    0,
    0,
    image.naturalWidth,
    image.naturalHeight,
    0,
    0,
    image.naturalWidth,
    image.naturalHeight,
  );
  ctx.restore();
}

export default function App() {
  const [imgSrc, setImgSrc] = useState('');
  const [crop, setCrop] = useState<Crop>();
  const [completedCrop, setCompletedCrop] = useState<PixelCrop>();
  const [aspect, setAspect] = useState<number | undefined>(1);
  const [selectedPlatform, setSelectedPlatform] = useState(PLATFORMS[0]);
  const [isProcessing, setIsProcessing] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  const onSelectFile = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles && acceptedFiles.length > 0) {
      setCrop(undefined); // Makes crop preview update between images
      const reader = new FileReader();
      reader.addEventListener('load', () => setImgSrc(reader.result?.toString() || ''));
      reader.readAsDataURL(acceptedFiles[0]);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: onSelectFile,
    accept: { 'image/*': [] },
    multiple: false
  });

  function onImageLoad(e: React.SyntheticEvent<HTMLImageElement>) {
    if (aspect) {
      const { width, height } = e.currentTarget;
      setCrop(centerAspectCrop(width, height, aspect));
    }
  }

  // Update preview canvas when crop changes
  useEffect(() => {
    if (
      completedCrop?.width &&
      completedCrop?.height &&
      imgRef.current &&
      previewCanvasRef.current
    ) {
      canvasPreview(
        imgRef.current,
        previewCanvasRef.current,
        completedCrop,
        1,
        0,
      );
    }
  }, [completedCrop]);


  const downloadSingle = async () => {
    if (!completedCrop || !previewCanvasRef.current) return;

    const canvas = previewCanvasRef.current;
    
    // For single download, resize to target dimensions
    const outputCanvas = document.createElement('canvas');
    outputCanvas.width = selectedPlatform.width;
    outputCanvas.height = selectedPlatform.height;
    const ctx = outputCanvas.getContext('2d');
    
    if (ctx) {
        ctx.drawImage(canvas, 0, 0, outputCanvas.width, outputCanvas.height);
        outputCanvas.toBlob((blob) => {
            if (blob) {
                saveAs(blob, `${selectedPlatform.id}.png`);
            }
        });
    }
  };

  const downloadAll = async () => {
    if (!imgRef.current) return;
    setIsProcessing(true);
    
    const zip = new JSZip();
    const image = imgRef.current;
    
    // Create a temporary canvas for processing
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // For each platform, calculate the center crop automatically
    // (Since user only manually cropped ONE aspect ratio, we auto-crop the others)
    
    for (const platform of PLATFORMS) {
       canvas.width = platform.width;
       canvas.height = platform.height;
       
       // Calculate "cover" fit (center crop logic)
       const scale = Math.max(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight);
       const scaledWidth = image.naturalWidth * scale;
       const scaledHeight = image.naturalHeight * scale;
       const x = (canvas.width - scaledWidth) / 2;
       const y = (canvas.height - scaledHeight) / 2;
       
       // Clear and draw
       ctx.clearRect(0, 0, canvas.width, canvas.height);
       ctx.drawImage(image, x, y, scaledWidth, scaledHeight);
       
       const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
       if (blob) zip.file(`${platform.id}.png`, blob);
    }

    const content = await zip.generateAsync({ type: 'blob' });
    saveAs(content, 'social-assets-pack.zip');
    setIsProcessing(false);
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white font-sans selection:bg-blue-500 selection:text-white">
      
      {/* Navbar */}
      <nav className="border-b border-gray-800 bg-gray-900/50 backdrop-blur sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
            <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
                    <ImageIcon className="text-white w-5 h-5" />
                </div>
                <span className="font-bold text-xl tracking-tight">SocialResizer</span>
            </div>
            <div className="text-sm text-gray-400">
                Free Tool
            </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        
        {/* Header */}
        <div className="text-center mb-16 space-y-4">
            <h1 className="text-5xl md:text-6xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 via-purple-500 to-pink-500 pb-2">
            One Image. Everywhere.
            </h1>
            <p className="text-xl text-gray-400 max-w-2xl mx-auto">
            Upload once. Get perfectly optimized images for Instagram, Twitter, LinkedIn, and YouTube instantly. No signup required.
            </p>
        </div>

        {/* Editor Area */}
        {!imgSrc ? (
          <div 
            {...getRootProps()} 
            className={`
                max-w-3xl mx-auto border-2 border-dashed rounded-2xl p-24 text-center cursor-pointer transition-all duration-300
                ${isDragActive 
                    ? 'border-blue-500 bg-blue-500/10 scale-[1.02]' 
                    : 'border-gray-700 hover:border-gray-500 hover:bg-gray-800/50'
                }
            `}
          >
            <input {...getInputProps()} />
            <div className="w-20 h-20 bg-gray-800 rounded-full flex items-center justify-center mx-auto mb-6 shadow-xl ring-1 ring-white/10">
                <Upload className="w-10 h-10 text-gray-400" />
            </div>
            <p className="text-2xl font-semibold text-white mb-2">Drop your image here</p>
            <p className="text-gray-500">Supports JPG, PNG, WebP up to 10MB</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            
            {/* Sidebar Controls */}
            <div className="lg:col-span-4 space-y-6">
              <div className="bg-gray-800/50 backdrop-blur border border-gray-700 rounded-xl p-6 shadow-xl">
                <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">Platform Preset</h3>
                <div className="space-y-2">
                  {PLATFORMS.map(p => (
                    <button
                      key={p.id}
                      onClick={() => {
                        setSelectedPlatform(p);
                        setAspect(p.aspect);
                        if (imgRef.current) {
                           setCrop(centerAspectCrop(imgRef.current.width, imgRef.current.height, p.aspect));
                        }
                      }}
                      className={`w-full flex items-center justify-between px-4 py-3 rounded-lg transition-all border ${
                        selectedPlatform.id === p.id 
                          ? 'bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-500/20' 
                          : 'bg-gray-700/50 border-transparent text-gray-300 hover:bg-gray-700 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        {p.icon}
                        <span className="font-medium">{p.name}</span>
                      </div>
                      <span className="text-xs opacity-60 font-mono">{p.width}x{p.height}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-gray-800/50 backdrop-blur border border-gray-700 rounded-xl p-6 shadow-xl space-y-4">
                  <button
                    onClick={downloadSingle}
                    className="w-full py-3 bg-white text-gray-900 hover:bg-gray-100 rounded-lg font-bold flex items-center justify-center gap-2 transition-all"
                  >
                    <Download className="w-4 h-4" />
                    Download {selectedPlatform.name}
                  </button>

                  <button
                    onClick={downloadAll}
                    disabled={isProcessing}
                    className="w-full py-3 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white rounded-lg font-bold flex items-center justify-center gap-2 transition-all shadow-lg hover:shadow-blue-500/20 disabled:opacity-50 disabled:cursor-wait"
                  >
                    {isProcessing ? (
                        <span className="animate-pulse">Processing...</span>
                    ) : (
                        <>
                            <CheckCircle className="w-4 h-4" />
                            Download All Formats (ZIP)
                        </>
                    )}
                  </button>
                  
                  <button 
                    onClick={() => setImgSrc('')}
                    className="w-full py-2 text-gray-500 hover:text-white text-sm transition-colors"
                  >
                    Start Over
                  </button>
              </div>
            </div>

            {/* Main Editor */}
            <div className="lg:col-span-8 bg-gray-950 border border-gray-800 rounded-xl p-8 flex items-center justify-center min-h-[600px] shadow-2xl relative overflow-hidden group">
                <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 pointer-events-none"></div>
                
                <ReactCrop
                    crop={crop}
                    onChange={(_, percentCrop) => setCrop(percentCrop)}
                    onComplete={(c) => setCompletedCrop(c)}
                    aspect={aspect}
                    className="max-h-[700px] z-10 shadow-2xl ring-1 ring-white/10 rounded-lg overflow-hidden"
                >
                    <img
                    ref={imgRef}
                    alt="Upload"
                    src={imgSrc}
                    onLoad={onImageLoad}
                    style={{ maxHeight: '700px', maxWidth: '100%', display: 'block' }}
                    />
                </ReactCrop>
                
                {/* Hidden canvas for preview generation */}
                <canvas
                    ref={previewCanvasRef}
                    style={{
                        display: 'none',
                        objectFit: 'contain',
                        width: completedCrop?.width,
                        height: completedCrop?.height,
                    }}
                />
            </div>
          </div>
        )}
      </main>
      
      {/* Footer */}
      <footer className="border-t border-gray-800 mt-20 py-8 text-center text-gray-600 text-sm">
        <p>&copy; {new Date().getFullYear()} SocialResizer. Built by Ishaan.</p>
      </footer>
    </div>
  );
}
