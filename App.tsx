import React, { useState, useCallback, useMemo } from 'react';
import { AppStatus, UploadedFile, EditResult } from './types';
import { editImage, generateEditPrompt } from './services/geminiService';
import { UploadIcon, SparklesIcon, TrashIcon, LightbulbIcon, DownloadIcon, ShareIcon, SpinnerIcon } from './components/icons';

const App: React.FC = () => {
  const [status, setStatus] = useState<AppStatus>(AppStatus.Idle);
  const [uploadedFile, setUploadedFile] = useState<UploadedFile | null>(null);
  const [editResult, setEditResult] = useState<EditResult | null>(null);
  const [prompt, setPrompt] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isGeneratingPrompt, setIsGeneratingPrompt] = useState<boolean>(false);

  const samplePrompts = [
    'Add a funny hat',
    'Make it a pencil sketch',
    'Cyberpunk city background',
    'Add cool sunglasses',
    'Vintage photo effect',
    'Place a cute cat',
  ];

  const handleFileChange = useCallback((files: FileList | null) => {
    if (files && files[0]) {
      const file = files[0];
      if (!file.type.startsWith('image/')) {
        setError('Please upload a valid image file.');
        return;
      }
      setError(null);
      const reader = new FileReader();
      reader.onload = (e) => {
        const base64 = e.target?.result as string;
        const [header, data] = base64.split(',');
        const mimeType = header.match(/:(.*?);/)?.[1];
        if (data && mimeType) {
          setUploadedFile({ file, base64: data, mimeType });
        } else {
            setError("Could not read image file.");
        }
      };
      reader.onerror = () => {
        setError("Failed to read the file.");
      }
      reader.readAsDataURL(file);
    }
  }, []);

  const handleSubmit = async () => {
    if (!uploadedFile || !prompt) {
      setError('Please upload an image and enter a prompt.');
      return;
    }
    setStatus(AppStatus.Processing);
    setError(null);
    setEditResult(null);

    try {
      const result = await editImage(uploadedFile.base64, uploadedFile.mimeType, prompt);
      setEditResult(result);
      setStatus(AppStatus.Success);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'An unexpected error occurred.';
      setError(errorMessage);
      setStatus(AppStatus.Error);
    }
  };

  const handleGeneratePrompt = async () => {
    if (!uploadedFile) return;

    setIsGeneratingPrompt(true);
    setError(null);

    try {
        const generatedPrompt = await generateEditPrompt(uploadedFile.base64, uploadedFile.mimeType);
        setPrompt(generatedPrompt);
    } catch (err: unknown) {
        const errorMessage = err instanceof Error ? err.message : 'An unexpected error occurred.';
        setError(errorMessage);
    } finally {
        setIsGeneratingPrompt(false);
    }
  };
  
  const handleReset = () => {
    setStatus(AppStatus.Idle);
    setUploadedFile(null);
    setEditResult(null);
    setPrompt('');
    setError(null);
  };

  const handleDownload = () => {
    if (editResult?.imageBase64) {
      const link = document.createElement('a');
      link.href = editResult.imageBase64;
      link.download = 'edited-by-nano-banana.png';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const handleShare = async () => {
    if (editResult?.imageBase64 && navigator.share) {
      try {
        const response = await fetch(editResult.imageBase64);
        const blob = await response.blob();
        const file = new File([blob], 'edited-by-nano-banana.png', { type: blob.type });

        if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
              files: [file],
              title: 'Edited with Nano Banana',
              text: 'Check out this image I edited!',
            });
        } else {
            setError("Your browser does not support sharing files directly.");
        }
      } catch (error) {
        if (error instanceof Error && error.name !== 'AbortError') {
             setError('Could not share the image.');
        }
      }
    }
  };

  const dragEvents = {
    onDragEnter: (e: React.DragEvent<HTMLElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(true);
    },
    onDragLeave: (e: React.DragEvent<HTMLElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
    },
    onDragOver: (e: React.DragEvent<HTMLElement>) => {
        e.preventDefault();
        e.stopPropagation();
    },
    onDrop: (e: React.DragEvent<HTMLElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
        handleFileChange(e.dataTransfer.files);
    },
  };

  const MemoizedImage = React.memo(({ src, alt }: { src: string, alt: string }) => (
    <img src={src} alt={alt} className="max-w-full max-h-full object-contain" />
  ));
  
  const editorView = (
    <div className="w-full flex flex-col md:flex-row gap-6">
        {/* Left Panel: Original Image */}
        <div className="flex-1 flex flex-col gap-4 bg-white/5 backdrop-blur-md rounded-2xl p-4 border border-white/10 shadow-2xl shadow-black/20">
            <h2 className="font-bold text-xl text-center bg-clip-text text-transparent bg-gradient-to-br from-gray-200 to-gray-400 shrink-0">Original</h2>
            <div className="w-full flex-1 bg-black/30 rounded-lg overflow-hidden flex items-center justify-center relative group min-h-0">
                {uploadedFile && (
                    <>
                        <MemoizedImage src={`data:${uploadedFile.mimeType};base64,${uploadedFile.base64}`} alt="Original upload" />
                        <button 
                            onClick={handleReset} 
                            className="absolute top-3 right-3 p-2 bg-black/50 rounded-full text-white/70 hover:text-white hover:bg-red-500/90 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 focus:ring-offset-gray-900 transition-all duration-200 opacity-0 group-hover:opacity-100 focus:opacity-100"
                            aria-label="Remove image"
                            title="Remove image"
                        >
                            <TrashIcon className="w-5 h-5" />
                        </button>
                    </>
                )}
            </div>
        </div>

        {/* Right Panel: Prompt and Result */}
        <div className={`flex-1 flex flex-col gap-4 bg-white/5 backdrop-blur-md rounded-2xl p-4 border shadow-2xl shadow-black/20 transition-colors duration-300 ${status === AppStatus.Processing ? 'border-purple-500/50' : 'border-white/10'}`}>
            <h2 className="font-bold text-xl text-center bg-clip-text text-transparent bg-gradient-to-br from-purple-300 to-indigo-400 shrink-0">Edited</h2>
            
            <div className="flex-1 flex flex-col gap-4 min-h-0 overflow-y-auto custom-scrollbar">
                <div className="w-full flex-grow bg-black/30 rounded-lg overflow-hidden flex items-center justify-center relative min-h-0">
                    {status === AppStatus.Idle && (
                        <div className="text-center text-gray-500 flex flex-col items-center justify-center gap-2 p-4">
                            <SparklesIcon className="w-12 h-12 text-gray-600" />
                            <p className="font-medium">Your masterpiece awaits</p>
                            <p className="text-sm">Describe an edit and click "Generate" to see the magic.</p>
                        </div>
                    )}
                    {status === AppStatus.Processing && (
                        <div className="w-full h-full relative overflow-hidden">
                            <div
                                className="absolute inset-0 bg-gradient-to-r from-purple-600/40 to-indigo-600/40 opacity-70"
                                style={{ 
                                    animation: 'shimmer 2.5s ease-in-out infinite',
                                    transform: 'translateX(-100%)',
                                }}
                            />
                            <div className="relative z-10 flex h-full w-full flex-col items-center justify-center gap-4 p-4 text-center">
                                <SparklesIcon className="h-16 w-16 text-white/90 animate-pulse" style={{ animationDuration: '2s' }} />
                                <div className="text-white">
                                    <p className="text-xl font-bold">Generating masterpiece...</p>
                                    <p className="mt-1 text-sm text-white/70">The AI is painting with pixels, please wait.</p>
                                </div>
                            </div>
                        </div>
                    )}
                     {(status === AppStatus.Success && editResult?.imageBase64) && (
                        <MemoizedImage src={editResult.imageBase64} alt="Edited result" />
                    )}
                     {(status === AppStatus.Error || (status === AppStatus.Success && !editResult?.imageBase64)) && (
                         <div className="p-4 text-center text-red-400">
                             <p className="font-semibold">Couldn't generate image.</p>
                             {error && <p className="text-sm text-red-500/80 mt-2">{error}</p>}
                         </div>
                     )}
                </div>

                {status === AppStatus.Success && editResult?.imageBase64 && (
                    <div className="flex items-center justify-end gap-3 shrink-0">
                        {navigator.share && (
                            <button
                                onClick={handleShare}
                                className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-gray-700/60 text-gray-200 text-sm font-medium rounded-lg hover:bg-gray-600/80 transition-all duration-200 transform hover:-translate-y-px focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 focus:ring-offset-gray-900"
                                aria-label="Share edited image"
                                title="Share"
                            >
                                <ShareIcon className="w-4 h-4" />
                                Share
                            </button>
                        )}
                        <button
                            onClick={handleDownload}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700 transition-all duration-200 transform hover:-translate-y-px focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 focus:ring-offset-gray-900"
                            aria-label="Download edited image"
                            title="Download"
                        >
                            <DownloadIcon className="w-4 h-4" />
                            Download
                        </button>
                    </div>
                )}

                {status === AppStatus.Success && editResult?.text && (
                     <p className="text-sm text-gray-400 p-3 bg-black/20 rounded-md shrink-0">{editResult.text}</p>
                 )}
            </div>
            
            <div className="flex flex-col gap-3 pt-4 shrink-0">
                 <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="Describe your edit..."
                    className="w-full bg-gray-900/70 border border-white/10 rounded-lg p-3 focus:ring-2 focus:ring-purple-500 focus:border-purple-500 focus:outline-none text-gray-200 resize-none transition-all duration-200 placeholder:text-gray-500"
                    rows={2}
                    disabled={status === AppStatus.Processing || isGeneratingPrompt}
                 />
                 <div className="flex flex-wrap gap-2 text-xs">
                    {samplePrompts.map((p) => (
                        <button
                            key={p}
                            onClick={() => setPrompt(p)}
                            disabled={status === AppStatus.Processing || isGeneratingPrompt}
                            className="px-3 py-1 bg-white/5 text-gray-300 rounded-full hover:bg-white/10 hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {p}
                        </button>
                    ))}
                 </div>
                 <div className="flex items-center gap-3">
                    <button
                        onClick={handleGeneratePrompt}
                        disabled={status === AppStatus.Processing || isGeneratingPrompt}
                        className="p-3 bg-gray-900/70 border border-white/10 rounded-lg text-purple-400 hover:border-purple-500/50 hover:text-purple-300 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                        aria-label="Generate prompt idea"
                        title="Generate prompt idea"
                    >
                        <LightbulbIcon className={`w-6 h-6 ${isGeneratingPrompt ? 'animate-pulse' : ''}`} />
                    </button>
                    <button
                        onClick={handleSubmit}
                        disabled={status === AppStatus.Processing || !prompt || isGeneratingPrompt}
                        className="flex-grow flex items-center justify-center gap-3 bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold py-3 px-4 rounded-lg hover:from-purple-700 hover:to-indigo-700 transition-all duration-300 transform hover:scale-[1.02] focus:outline-none focus:ring-4 focus:ring-purple-500/50 disabled:opacity-50 disabled:cursor-not-allowed disabled:scale-100"
                    >
                        {status === AppStatus.Processing ? (
                            <>
                                <SpinnerIcon className="w-5 h-5 animate-spin" />
                                <span className="text-lg">Generating...</span>
                            </>
                        ) : (
                            <>
                                <SparklesIcon className="w-6 h-6"/>
                                <span className="text-lg">Generate</span>
                            </>
                        )}
                    </button>
                 </div>
            </div>
        </div>
    </div>
  );

  const uploaderView = (
    <div
      {...dragEvents}
      className="w-full h-full flex flex-col items-center justify-center p-8 text-center"
    >
        <div className={`relative w-full max-w-lg bg-white/5 border-2 border-dashed rounded-2xl p-12 transition-all duration-300 group ${isDragging ? 'border-purple-500 bg-purple-500/10 scale-105 shadow-2xl shadow-purple-500/20' : 'border-white/20 hover:border-white/40'}`}>
            <div className={`absolute -inset-2 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 blur-xl opacity-0 transition-opacity duration-500 ${isDragging ? 'opacity-30' : 'group-hover:opacity-20 animate-pulse'}`} style={{animationDuration: '4s'}}></div>
            <input
                type="file"
                id="file-upload"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                onChange={(e) => handleFileChange(e.target.files)}
                accept="image/*"
            />
            <label htmlFor="file-upload" className="relative flex flex-col items-center justify-center cursor-pointer">
                <UploadIcon className={`w-16 h-16 text-gray-400 mb-4 transition-transform duration-300 transform ${isDragging ? 'scale-110 text-purple-400' : 'group-hover:scale-110 group-hover:text-white'}`} />
                <h2 className="text-2xl font-bold text-gray-200">Drag & drop your photo</h2>
                <p className="text-gray-500 mt-2">or click to browse</p>
            </label>
        </div>
        {error && <p className="text-red-500 mt-6">{error}</p>}
    </div>
  );
  
  const BackgroundPattern = () => (
    <div className="absolute inset-0 z-[-1] overflow-hidden">
        <div className="absolute inset-0 bg-black opacity-50"></div>
        <svg width="100%" height="100%" xmlns="http://www.w-org/2000/svg">
            <defs>
                <pattern id="smallGrid" width="10" height="10" patternUnits="userSpaceOnUse">
                    <path d="M 10 0 L 0 0 0 10" fill="none" stroke="rgba(107, 114, 128, 0.1)" strokeWidth="0.5"/>
                </pattern>
                <pattern id="grid" width="100" height="100" patternUnits="userSpaceOnUse">
                    <rect width="100" height="100" fill="url(#smallGrid)"/>
                    <path d="M 100 0 L 0 0 0 100" fill="none" stroke="rgba(107, 114, 128, 0.2)" strokeWidth="1"/>
                </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#grid)" />
        </svg>
    </div>
  );


  return (
    <main className="bg-gray-900 text-white min-h-screen flex flex-col relative">
        <BackgroundPattern />
        <header className="w-full p-6 flex justify-between items-center z-10 shrink-0">
            <h1 className="text-2xl font-bold tracking-tighter bg-clip-text text-transparent bg-gradient-to-r from-purple-400 via-pink-400 to-indigo-500 flex items-center gap-2">
                <SparklesIcon className="w-6 h-6 opacity-80" />
                Nano Banana Editor
            </h1>
        </header>
        <div className="flex-1 w-full max-w-7xl mx-auto flex flex-col p-6 min-h-0">
          {uploadedFile ? editorView : uploaderView}
        </div>
    </main>
  );
};

export default App;
