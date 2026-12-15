/// <reference types="vite/client" />
import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Play, Upload, Image as ImageIcon, Download, Loader2, Sparkles, AlertCircle, CheckCircle2,
  X, Trash2, ArchiveRestore, ZoomIn, RefreshCw, ChevronLeft, ChevronRight, Layers,
  Camera, Sun, Moon, Wind, Box, Zap, Eye, MousePointer2, Sliders, BarChart3,
  Clock, Check, Copy, MoreHorizontal, Filter, Search, Grid, List, Settings,
  Monitor, Smartphone, Tablet, Maximize2, Minimize2, Volume2, VolumeX, Plus, Minus, ChevronDown,
  LayoutGrid, LayoutList, Share2, Info, HelpCircle, User, FolderOpen, Cloud, EyeOff
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI } from "@google/genai";
import JSZip from 'jszip';
import { auth, loginWithGoogle, logout } from './firebase';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';

const BlobImage = ({ src, alt, className, loading }: { src: string, alt?: string, className?: string, loading?: "lazy" | "eager" }) => {
  const [objectUrl, setObjectUrl] = useState<string>(src?.startsWith('data:') ? '' : src);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    if (!src || !src.startsWith('data:')) {
      setObjectUrl(src || '');
      return;
    }
    
    let active = true;
    let createdUrl = '';

    const createUrl = async () => {
      try {
        const parts = src.split(',');
        const header = parts[0];
        let base64 = parts[1];
        
        const mime = header.split(':')[1]?.split(';')[0];
        
        // Convert URL-safe Base64 to standard Base64
        base64 = base64.replace(/-/g, '+').replace(/_/g, '/');
        while (base64.length % 4 !== 0) {
          base64 += '=';
        }
        
        const binary = atob(base64);
        const array = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          array[i] = binary.charCodeAt(i);
        }
        const blob = new Blob([array], { type: mime });
        createdUrl = URL.createObjectURL(blob);
      } catch (e) {
        console.warn("BlobImage fallback:", e);
        createdUrl = src;
      }
      
      if (active) {
        setObjectUrl(createdUrl);
      } else if (createdUrl.startsWith('blob:')) {
        URL.revokeObjectURL(createdUrl);
      }
    };

    createUrl();

    return () => {
      active = false;
      if (createdUrl && createdUrl.startsWith('blob:')) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [src]);

  if (!objectUrl && !hasError) {
    return <div className={`animate-pulse bg-black/10 dark:bg-white/10 ${className}`} />;
  }

  return (
    <img 
      src={objectUrl} 
      alt={alt} 
      className={`bg-white ${className || ''}`} 
      loading={loading}
      onError={() => setHasError(true)} 
    />
  );
};

const SCENE_PROMPT_TEMPLATE = `任务：将产品无缝融入逼真的商业摄影生活场景中。
【消除“悬浮/违和感”的核心规则】：
1. 场景选择与风格统一 (极其重要)：根据产品自身的属性和风格，将其自然地放置在最符合物理逻辑的真实室内环境中。
- 多样性与位置：不要局限于少数几种场景。将产品放在它在现实中最自然的使用或展示位置。
- 风格匹配：室内装修风格必须保持一致。例如，斯堪的纳维亚风格对应斯堪的纳维亚装饰；日系对应日式装饰；美式、欧式或奢华风格同理。这仅作为参考以确保画面美学统一，不要限制创造力。
- 主题氛围：尝试在室内环境中自然地融入圣诞节日氛围，且必须与所选的室内风格和谐融合。
- 严格禁止：夜景、雪景或户外环境。
2. 真实物理尺寸与比例参考 (极其重要)：根据产品不同的属性，动态呈现其真实的物理比例。参考常规实际产品尺寸高度（例如桌面小件可为15英寸、18英寸高；落地级大件可达到18英寸、24英寸、30英寸、48英寸、60英寸甚至72英寸高等）。需通过场景透视关系（例如放在桌面、靠在墙边、或者与窗、家具对比）智能调整产品大小，不要强制生成超大尺寸，展现出与产品匹配的体量感与高度。
3. 光影设置 (极其重要)：必须使用明亮、均匀且偏冷的【正面自然光】，配合柔和阴影。严格禁止：逆光/背光（Backlighting）、侧逆光、日落、黄昏光、刺眼直射光或过于偏暖/发黄/偏冷/发蓝的色调，确保产品正面受光均匀。
4. 和谐重打光与边缘融合：你必须调整产品的受光面强弱和对比度，使其与明亮的白昼环境完美匹配。应用全局光照和环境光遮蔽（AO）。允许柔和的环境光在产品边缘产生微弱的轮廓反光（Rim Lighting）以彻底消除抠图感。
5. 完美的物理接地：让产品牢牢“锚定”于表面。在正下方生成深邃且符合物理几何规律的【接触阴影（Contact Shadows）】，并延伸出单向投射阴影。若表面反光（如大理石、木抛光），需加入产品轻微模糊的倒影。
6. 材质写实度强化：表现出产品的物理光学材质特性（例如：玉制/塑料的次表面散射效应，金属高光微反射）。
7. 电影级空间背景：使用自然美丽的浅景深镜头效果（Bokeh）使背景适度失焦，确立绝对清晰的主体视觉中心。
8. 输出尺寸 (极度严格)：生成的图像必须且强制规定为 1000x1000 像素的正方形解析度。
最终画面质量：超写实商业白昼摄影，8K 极限分辨率，大师级融合杰作，自然共生毫无修图干预痕迹。`;

// --- IndexedDB ---
const DB_NAME = 'EcomImageLab_V5';
const STORE_NAME = 'records';
const STATE_STORE = 'app_state';
const SOURCE_STORE = 'source_images';

const initDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 5);
    request.onupgradeneeded = (e: any) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('timestamp', 'timestamp', { unique: false });
      }
      if (!db.objectStoreNames.contains(STATE_STORE)) {
        db.createObjectStore(STATE_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(SOURCE_STORE)) {
        const sourceStore = db.createObjectStore(SOURCE_STORE, { keyPath: 'id' });
        sourceStore.createIndex('timestamp', 'timestamp', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject('数据库错误');
  });
};

const saveToDB = async (item: any) => {
  const db = await initDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  tx.objectStore(STORE_NAME).put(item);
  return new Promise((r) => tx.oncomplete = () => r(null));
};

const deleteFromDB = async (id: string) => {
  const db = await initDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  tx.objectStore(STORE_NAME).delete(id);
  return new Promise((r) => tx.oncomplete = () => r(null));
};

const getFromDB = async (): Promise<any[]> => {
  const db = await initDB();
  const tx = db.transaction(STORE_NAME, 'readonly');
  const req = tx.objectStore(STORE_NAME).getAll();
  return new Promise((r) => req.onsuccess = () => {
    let results = req.result.sort((a: any, b: any) => (b.timestamp || 0) - (a.timestamp || 0));
    results = results.map((res: any) => {
      if (res.url && res.url.includes('\n')) {
        res.url = res.url.replace(/\s+/g, '');
      }
      return res;
    });
    r(results);
  });
};

const saveSourceImageToDB = async (item: any) => {
  const db = await initDB();
  const tx = db.transaction(SOURCE_STORE, 'readwrite');
  tx.objectStore(SOURCE_STORE).put(item);
  return new Promise((r) => tx.oncomplete = () => r(null));
};

const getSourceImagesFromDB = async (): Promise<any[]> => {
  const db = await initDB();
  const tx = db.transaction(SOURCE_STORE, 'readonly');
  const req = tx.objectStore(SOURCE_STORE).getAll();
  return new Promise((r) => req.onsuccess = () => r(req.result.sort((a: any, b: any) => a.timestamp - b.timestamp)));
};

const deleteSourceImageFromDB = async (id: string) => {
  const db = await initDB();
  const tx = db.transaction(SOURCE_STORE, 'readwrite');
  tx.objectStore(SOURCE_STORE).delete(id);
  return new Promise((r) => tx.oncomplete = () => r(null));
};

const clearSourceImagesDB = async () => {
  const db = await initDB();
  const tx = db.transaction(SOURCE_STORE, 'readwrite');
  tx.objectStore(SOURCE_STORE).clear();
  return new Promise((r) => tx.oncomplete = () => r(null));
};

const saveAppState = async (state: any) => {
  const db = await initDB();
  const tx = db.transaction(STATE_STORE, 'readwrite');
  tx.objectStore(STATE_STORE).put({ id: 'current', ...state });
  return new Promise((r) => tx.oncomplete = () => r(null));
};

const getAppState = async (): Promise<any> => {
  const db = await initDB();
  const tx = db.transaction(STATE_STORE, 'readonly');
  const req = tx.objectStore(STATE_STORE).get('current');
  return new Promise((r) => {
    req.onsuccess = () => r(req.result);
    req.onerror = () => r(null);
  });
};

const clearAppState = async () => {
  const db = await initDB();
  const tx = db.transaction(STATE_STORE, 'readwrite');
  tx.objectStore(STATE_STORE).delete('current');
  return new Promise((r) => tx.oncomplete = () => r(null));
};

const generateUniqueId = () => Date.now().toString(36) + '-' + Math.random().toString(36).substr(2, 9);

declare const google: any;
let driveAccessToken = '';
let tokenExpirationTime = 0;

const getDriveAccessToken = (): Promise<string> => {
  return new Promise((resolve, reject) => {
    const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!CLIENT_ID) {
      reject(new Error("未配置 VITE_GOOGLE_CLIENT_ID 环境变量。请在 Settings 或 .env 文件中添加该变量以使用 Google Drive 功能。"));
      return;
    }
    if (driveAccessToken && Date.now() < tokenExpirationTime) {
      resolve(driveAccessToken);
      return;
    }
    try {
      const client = google.accounts.oauth2.initTokenClient({
        client_id: CLIENT_ID,
        scope: 'https://www.googleapis.com/auth/drive.file',
        callback: (response: any) => {
          if (response.access_token) {
            driveAccessToken = response.access_token;
            tokenExpirationTime = Date.now() + (3500 * 1000); 
            resolve(response.access_token);
          } else {
            reject(new Error('Auth failed: ' + (response.error || 'Unknown error')));
          }
        },
      });
      client.requestAccessToken();
    } catch (error) {
      reject(error);
    }
  });
};

const uploadToGoogleDrive = async (dataUrl: string, fileName: string) => {
  try {
    const token = await getDriveAccessToken();
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    
    const metadata = { name: fileName, mimeType: blob.type };
    const form = new FormData();
    form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
    form.append('file', blob);

    const uploadRes = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form
    });
    
    if (!uploadRes.ok) throw new Error(await uploadRes.text());
    return true;
  } catch(e: any) {
    if (e.message?.includes('未配置')) throw e;
    throw new Error('云盘上传错误: ' + e.message);
  }
};

const App = () => {
  const [sourceImages, setSourceImages] = useState<any[]>([]);
  const [genCounts, setGenCounts] = useState({ standard: 4, pendant: 0, scene: 20, pendant_scene: 0 });
  const [results, setResults] = useState<any[]>([]);
  const [currentSessionResults, setCurrentSessionResults] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'current' | 'history'>('current');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [totalGenTasks, setTotalGenTasks] = useState(0);
  const [currentGenTask, setCurrentGenTask] = useState(0);
  const [subStatus, setSubStatus] = useState('');
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const [resolution, setResolution] = useState('1000');
  const [showModelSettings, setShowModelSettings] = useState(false);
  
  // Custom Prompt States
  const [useCustomPrompt, setUseCustomPrompt] = useState(false);
  const [defaultPromptText, setDefaultPromptText] = useState(() => {
    return SCENE_PROMPT_TEMPLATE;
  });
  const [customPromptText, setCustomPromptText] = useState(() => {
    return SCENE_PROMPT_TEMPLATE;
  });
  const [promptHistory, setPromptHistory] = useState<any[]>(() => JSON.parse(localStorage.getItem('promptHistory') || '[]'));
  const [showPromptHistory, setShowPromptHistory] = useState(false);
  const [showPromptZoom, setShowPromptZoom] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [timeFilter, setTimeFilter] = useState('all');
  const [genTypeFilter, setGenTypeFilter] = useState<'all' | 'strategy' | 'group'>('all');
  const [sourceSortBy, setSourceSortBy] = useState('sku');
  const [refineText, setRefineText] = useState('');
  const [showRefineInput, setShowRefineInput] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isStrategyExpanded, setIsStrategyExpanded] = useState(true);
  const [stats, setStats] = useState({
    totalGenerated: 0,
    failedCount: 0
  });
  const [errorLogs, setErrorLogs] = useState<any[]>([]);
  const [isLogOpen, setIsLogOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [viewer, setViewer] = useState<any>({ isOpen: false, images: [], currentIndex: 0 });
  const [selectedModel, setSelectedModel] = useState('gemini-2.5-flash-image');
  const [geminiProxyApiKey, setGeminiProxyApiKey] = useState(() => localStorage.getItem('geminiProxyApiKey') || localStorage.getItem('proxyApiKey') || '');
  const [gptProxyApiKey, setGptProxyApiKey] = useState(() => localStorage.getItem('gptProxyApiKey') || localStorage.getItem('proxyApiKey') || '');
  const [proxyProvider, setProxyProvider] = useState(() => localStorage.getItem('proxyProvider') || 'vectorengine');
  const [uiTheme, setUiTheme] = useState<'system' | 'light' | 'dark'>(() => (localStorage.getItem('uiTheme') as any) || 'system');
  
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [showApiKey, setShowApiKey] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);

  const modelSettingsRef = useRef<HTMLDivElement>(null);
  const settingsTimeoutRef = useRef<NodeJS.Timeout>();

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');

    const updateSystemTheme = (e: MediaQueryListEvent | MediaQueryList) => {
      if (uiTheme === 'system') {
        root.classList.remove('light', 'dark');
        root.classList.add(e.matches ? 'dark' : 'light');
      }
    };

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    if (uiTheme === 'system') {
      updateSystemTheme(mediaQuery);
      mediaQuery.addEventListener('change', updateSystemTheme);
    } else {
      root.classList.add(uiTheme);
    }

    return () => {
      mediaQuery.removeEventListener('change', updateSystemTheme);
    };
  }, [uiTheme]);

  useEffect(() => {
    localStorage.setItem('uiTheme', uiTheme);
  }, [uiTheme]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (modelSettingsRef.current && !modelSettingsRef.current.contains(event.target as Node)) {
        setShowModelSettings(false);
      }
    };

    if (showModelSettings) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showModelSettings]);

  const resetSettingsTimeout = () => {
    if (settingsTimeoutRef.current) {
      clearTimeout(settingsTimeoutRef.current);
    }
    settingsTimeoutRef.current = setTimeout(() => {
      setShowModelSettings(false);
    }, 10000);
  };

  useEffect(() => {
    if (showModelSettings) {
      resetSettingsTimeout();
    } else {
      if (settingsTimeoutRef.current) clearTimeout(settingsTimeoutRef.current);
    }
    return () => {
      if (settingsTimeoutRef.current) clearTimeout(settingsTimeoutRef.current);
    };
  }, [showModelSettings]);

  useEffect(() => {
    localStorage.setItem('geminiProxyApiKey', geminiProxyApiKey);
    localStorage.setItem('gptProxyApiKey', gptProxyApiKey);
    localStorage.setItem('proxyProvider', proxyProvider);
  }, [geminiProxyApiKey, gptProxyApiKey, proxyProvider]);

  useEffect(() => {
    localStorage.setItem('useCustomPrompt', useCustomPrompt.toString());
  }, [useCustomPrompt]);

  useEffect(() => {
    localStorage.setItem('defaultPromptText', defaultPromptText);
  }, [defaultPromptText]);

  useEffect(() => {
    localStorage.setItem('customPromptText', customPromptText);
  }, [customPromptText]);

  useEffect(() => {
    localStorage.setItem('promptHistory', JSON.stringify(promptHistory));
  }, [promptHistory]);

  const handleSavePromptToHistory = () => {
    const textToSave = useCustomPrompt ? customPromptText : defaultPromptText;
    if (!textToSave.trim()) return;
    const newHistory = [
      { id: Date.now().toString(), timestamp: Date.now(), prompt: textToSave },
      ...promptHistory.filter(h => h.prompt !== textToSave)
    ];
    setPromptHistory(newHistory);
    showNotify("场景提示词已保存到记忆历史");
  };

  const handleUseHistoryPrompt = (prompt: string) => {
    if (useCustomPrompt) {
      setCustomPromptText(prompt);
    } else {
      setDefaultPromptText(prompt);
    }
  };

  const handleDeletePromptHistory = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setPromptHistory(prev => prev.filter(h => h.id !== id));
  };

  const handleUpdatePromptHistoryName = (id: string, name: string) => {
    setPromptHistory(prev => prev.map(h => h.id === id ? { ...h, name } : h));
  };

  const handleModelChange = (model: string) => {
    setSelectedModel(model);
    if (model === 'gemini-3.1-flash-image-preview' || model === 'gpt-image-2-all') {
      setGenCounts({ standard: 0, pendant: 0, scene: 4, pendant_scene: 0 });
    } else if (model === 'gemini-2.5-flash-image') {
      setGenCounts({ standard: 4, pendant: 0, scene: 20, pendant_scene: 0 });
    }
  };

  const fileInputRef = useRef<HTMLInputElement>(null);
  const stopRequestedRef = useRef(false);
  const failedCountRef = useRef(0);

  useEffect(() => {
    getFromDB().then(data => {
      if(data) {
        setResults(data);
        setStats(prev => ({ ...prev, totalGenerated: data.length }));
      }
    });

    Promise.all([getSourceImagesFromDB(), getAppState()]).then(([imgs, state]) => {
      if (imgs && imgs.length > 0) {
        setSourceImages(imgs);
      }
      
      if (state) {
        if (state.genCounts) setGenCounts(state.genCounts);
        if (state.resolution) setResolution(state.resolution);
        failedCountRef.current = state.failedCount || 0;
        setStats(prev => ({ ...prev, failedCount: failedCountRef.current }));

        if (state.isAutoResuming && imgs && imgs.length > 0) {
          addErrorLog('检测到系统自动重载，正在为您无缝接续渲染产线...');
          setTimeout(() => {
            executeGenerationQueue(state.resumeIndex || 0, imgs, state.genCounts, state.resolution);
          }, 1500);
        }
      }
    });
  }, []);

  const addErrorLog = useCallback((msg: string) => {
    setErrorLogs(prev => [{ time: new Date().toLocaleTimeString(), msg }, ...prev].slice(0, 50));
  }, []);

  const showNotify = (msg: any, type: 'success' | 'warning' | 'error' = 'success') => {
    const safeMsg = typeof msg === 'object' ? JSON.stringify(msg) : String(msg);
    setToast({ show: true, message: safeMsg, type });
    setTimeout(() => setToast(t => ({ ...t, show: false })), 4500);
  };

  const updateCount = (mode: string, val: any) => {
    const parsed = parseInt(val, 10);
    const validVal = isNaN(parsed) ? 0 : Math.max(0, parsed);
    setGenCounts(prev => {
      const next = { ...prev, [mode]: validVal };
      if (mode === 'standard' && validVal > 0) {
        next.pendant = 0;
        if (next.pendant_scene > 0) {
          next.scene = next.pendant_scene;
          next.pendant_scene = 0;
        }
      } else if (mode === 'pendant' && validVal > 0) {
        next.standard = 0;
        if (next.scene > 0) {
          next.pendant_scene = next.scene;
          next.scene = 0;
        }
      }
      return next;
    });
  };

  const updateSourceImage = (id: string, field: string, value: any) => {
    setSourceImages(prev => {
      const next = [...prev];
      const idx = next.findIndex(img => img.id === id);
      if (idx !== -1) {
        next[idx] = { ...next[idx], [field]: value };
        saveSourceImageToDB(next[idx]);
      }
      return next;
    });
  };

  const handleClearSourceImages = () => {
    setSourceImages([]);
    clearSourceImagesDB();
  };

  const handleRemoveSourceImage = (id: string) => {
    setSourceImages(s => s.filter(i => i.id !== id));
    deleteSourceImageFromDB(id);
  };

  const toggleSelection = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    const currentVisibleIds = filteredResults.map(r => r.id);
    const allVisibleSelected = currentVisibleIds.length > 0 && currentVisibleIds.every(id => selectedIds.has(id));
    
    if (allVisibleSelected) {
      setSelectedIds(prev => {
        const next = new Set(prev);
        currentVisibleIds.forEach(id => next.delete(id));
        return next;
      });
    } else {
      setSelectedIds(prev => {
        const next = new Set(prev);
        currentVisibleIds.forEach(id => next.add(id));
        return next;
      });
    }
  };

  const handleRefine = async (image: any, feedback: string) => {
    if (isGenerating) return;
    setIsGenerating(true);
    setSubStatus('正在优化渲染...');
    setProgress(10);
    
    try {
      const url = await generateSingleImage(
        image.mimeType || 'image/png', 
        image.sourceBase64, 
        image.settings, 
        feedback
      );
      
      const updatedItem = { ...image, url, timestamp: Date.now() };
      
      setResults(prev => prev.map(item => item.id === image.id ? updatedItem : item));
      setCurrentSessionResults(prev => prev.map(item => item.id === image.id ? updatedItem : item));
      setViewer((v: any) => ({
        ...v,
        images: v.images.map((img: any) => img.id === image.id ? updatedItem : img)
      }));
      
      await saveToDB(updatedItem);
      showNotify("优化渲染完成", "success");
    } catch (e: any) {
      addErrorLog(`优化失败: ${e.message}`);
      showNotify(`优化失败: ${e.message}`, "error");
    } finally {
      setIsGenerating(false);
      setProgress(0);
    }
  };

  const handleSaveToDrive = async () => {
    const imagesToExport = results.filter(r => selectedIds.has(r.id));
    if (imagesToExport.length === 0) return showNotify("请先选择要保存的图片", "warning");

    setIsExporting(true);
    showNotify(`正在保存 ${imagesToExport.length} 张图片到 Google Drive...`, "success");

    try {
      const nameTracker: any = {};
      
      for (const res of imagesToExport) {
        const baseName = (res.sku || '未命名产品').trim();
        let finalName = baseName;
        
        if (nameTracker[baseName] !== undefined) {
          nameTracker[baseName]++;
          finalName = `${baseName} (${nameTracker[baseName]})`;
        } else {
          nameTracker[baseName] = 0;
        }

        const fileName = `${finalName}.jpg`;
        await uploadToGoogleDrive(res.url, fileName);
      }

      showNotify("全部图片已成功保存到 Google Drive", "success");
    } catch(err: any) {
      console.error(err);
      if (err.message?.includes('未配置')) {
        showNotify(err.message, "error");
      } else {
        showNotify("部分图片保存失败: " + err.message, "error");
      }
    }
  };

  const handleBatchDownload = async () => {
    const imagesToExport = results.filter(r => selectedIds.has(r.id));
    if (imagesToExport.length === 0) return showNotify("请先选择要导出的图片", "warning");

    setIsExporting(true);
    showNotify(`正在打包 ${imagesToExport.length} 张图片，请稍候...`, "success");

    try {
      const zip = new JSZip();
      const nameTracker: any = {};

      imagesToExport.forEach(res => {
        const baseName = (res.sku || '未命名产品').trim();
        let finalName = baseName;
        
        if (nameTracker[baseName] !== undefined) {
          nameTracker[baseName]++;
          finalName = `${baseName} (${nameTracker[baseName]})`;
        } else {
          nameTracker[baseName] = 0;
        }

        const base64Data = res.url.split(',')[1];
        if (res.settings?.genType === 'group_photo') {
          zip.folder('合照')?.file(`${finalName}.jpg`, base64Data, { base64: true });
        } else {
          zip.folder(baseName)?.file(`${finalName}.jpg`, base64Data, { base64: true });
        }
      });

      const content = await zip.generateAsync({ type: "blob" });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(content);
      a.download = `ImageForge_导出合集_${new Date().getTime()}.zip`;
      a.click();
      URL.revokeObjectURL(a.href);
      
      showNotify("导出成功！已打包建立独立分类文件夹", "success");
      setSelectedIds(new Set());
    } catch (e: any) {
      showNotify("打包过程中出现错误", "error");
      addErrorLog(`导出失败: ${e.message}`);
    } finally {
      setIsExporting(false);
    }
  };

  const handleDeleteSelected = async () => {
    if (selectedIds.size === 0) return showNotify("请先选择要删除的图片", "warning");
    
    const idsToDelete = Array.from(selectedIds);
    addErrorLog(`正在删除 ${idsToDelete.length} 张图片...`);

    try {
      await Promise.all(idsToDelete.map((id: string) => deleteFromDB(id)));
      
      setResults(prev => {
        const next = prev.filter(r => !selectedIds.has(r.id));
        setStats(s => ({ ...s, totalGenerated: next.length }));
        return next;
      });
      
      setSelectedIds(new Set());
      showNotify(`已成功删除 ${idsToDelete.length} 张图片`, "success");
    } catch (err) {
      console.error(err);
      showNotify("删除失败，请重试", "error");
      addErrorLog("删除操作失败，请检查数据库连接");
    }
  };

  const handleDeleteImage = async (id: string) => {
    try {
      await deleteFromDB(id);
      setResults(prev => {
        const next = prev.filter(r => r.id !== id);
        setStats(s => ({ ...s, totalGenerated: next.length }));
        return next;
      });
      setSelectedIds(prev => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      showNotify("图片已删除", "success");
    } catch (err) {
      showNotify("删除失败", "error");
      addErrorLog(`删除失败: ${id}`);
    }
  };

  const openResultViewer = (index: number) => {
    setViewer({ isOpen: true, images: results, currentIndex: index });
  };

  const closeViewer = useCallback(() => setViewer((v: any) => ({ ...v, isOpen: false })), []);
  const navigateViewer = useCallback((dir: 'next' | 'prev') => {
    setViewer((v: any) => ({ ...v, currentIndex: dir === 'next' ? Math.min(v.images.length - 1, v.currentIndex + 1) : Math.max(0, v.currentIndex - 1) }));
  }, []);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (!viewer.isOpen) return;
      if (e.key === 'ArrowLeft') navigateViewer('prev');
      if (e.key === 'ArrowRight') navigateViewer('next');
      if (e.key === 'Escape') closeViewer();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [viewer.isOpen, navigateViewer, closeViewer]);

  const generateSingleImage = async (mimeType: string, base64Data: string, currentSettings: any, feedback: string | null) => {
    const randomHash = Math.random().toString(36).substring(7);
    const mode = currentSettings?.genType || 'standard';
    const targetRes = currentSettings?.resolution || '1000';
    
    let basePrompt = "";
    if (mode === 'pendant') {
      basePrompt = `Task: Professional e-commerce product photography for a pendant/charm.
      CRITICAL RULES:
      1. Background MUST be exactly 100% PURE WHITE (#FFFFFF).
      2. EXTREME SCALE & CROP: The main pendant body MUST be scaled up to occupy the majority (70-80%) of the frame. To achieve this, let the attached string/rope extend off the top edge of the image (crop the top of the string). DO NOT try to fit the entire length of the string in the frame.
      3. MUST KEEP the string/rope attached to the pendant (just cropped at the top).
      4. MUST NOT include any sticks, props, hands, or stands. The pendant should appear naturally suspended.
      5. Auto-correct lighting to bright pristine studio daylight standards.
      Quality: Studio lit, razor sharp, extreme tight crop on the pendant body, highly detailed.`;

    } else if (mode === 'scene') {
      basePrompt = useCustomPrompt ? (customPromptText.trim() ? customPromptText : SCENE_PROMPT_TEMPLATE) : (defaultPromptText.trim() ? defaultPromptText : SCENE_PROMPT_TEMPLATE);

    } else if (mode === 'pendant_scene') {
      const defaultPendantScenePrompt = `Task: Seamlessly integrate the pendant/charm into a photorealistic Christmas tree scene.
      CRITICAL RULES TO ELIMINATE "PASTED" LOOK:
      1. MUST HANG ON A CHRISTMAS TREE: The pendant MUST be naturally suspended from a branch of a Christmas tree (pine/fir tree). The branch should slightly bend under the weight to show physical interaction.
      2. MUST KEEP the string/rope attached to the pendant, appearing to hang naturally from the pine branch. The string should wrap around the needle/branch realistically.
      3. SCENE & LIGHTING: High-end commercial festive lighting. Soft, diffused ambient light that highlights the product perfectly without being overly harsh. Use Global Illumination.
      4. HARMONIOUS RELIGHTING: Adapt the product's lighting to match the environment. Allow soft environmental light and subtle warm reflections from nearby fairy lights to wrap around the edges to eliminate the cut-out feeling.
      5. CINEMATIC BACKGROUND: Use a beautiful, natural shallow depth of field (Bokeh). The background should feature blurred pine needles and soft glowing Christmas fairy lights, keeping the sharp product as the absolute center of attention.
      Quality: Ultra-realistic commercial festive photography, 8k resolution, masterpiece, flawless edge integration, physical interaction.`;
      
      basePrompt = useCustomPrompt ? (customPromptText.trim() ? customPromptText : defaultPendantScenePrompt) : defaultPendantScenePrompt;

    } else {
      basePrompt = `Task: Premium Product Cutout Master Image.
      CRITICAL RULES:
      1. EXACTLY 100% PURE WHITE (#FFFFFF) BACKGROUND. No environments, no gray floors.
      2. EXTREME CLOSE-UP & MAXIMUM SCALE (CRUCIAL!): Absolutely IGNORE the original product size/scale! You MUST zoom in heavily and crop tightly. Enlarge the product so it literally touches the top, bottom, left, and right edges of the canvas. ZERO padding. ZERO empty margins. The object MUST take up exactly 95% of the total pixels. Do NOT generate small products.
      3. Auto-Correct Lighting: Boost exposure, contrast, and color vibrancy to pristine bright studio DAYLIGHT standards. Use volumetric lighting to create a sense of 3D depth. Avoid flat lighting.
      4. Grounding: ONLY a faint, minimalist soft contact shadow directly under the base to provide a sense of weight and physical presence.
      Quality: Photorealistic, 8k, absolutely extreme tight crop, highly detailed, professional studio lighting.`;
    }

    if (feedback) {
      basePrompt = `【USER COMMAND】: ${feedback}. Execute this immediately while maintaining base commercial quality. Base task: ${basePrompt}`;
    }

    let ai;
    let imageSize = "1K";
    const isProxyModel = selectedModel === 'gemini-3.1-flash-image-preview' || selectedModel === 'gpt-image-2-all';
    const isGptModel = selectedModel === 'gpt-image-2-all';
    const currentApiKey = (isGptModel ? gptProxyApiKey : geminiProxyApiKey).trim();
    
    if (isProxyModel) {
      if (!currentApiKey) throw new Error("请先配置中转商 API Key");
      const baseUrl = proxyProvider === 'yinli' ? 'https://yinli.one' : 'https://api.vectorengine.ai';
      if (!isGptModel) {
        ai = new GoogleGenAI({ apiKey: currentApiKey, httpOptions: { baseUrl } });
      }
      if (targetRes === '2000' || targetRes === '1500') imageSize = "2K";
      if (targetRes === '4000') imageSize = "4K";
    } else {
      ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    }
    
    const delays = [1000, 2000, 4000];

    for (let i = 0; i <= delays.length; i++) {
      if (stopRequestedRef.current) throw new Error("任务已由用户停止");
      try {
        if (i > 0) {
          const delay = delays[i - 1];
          for (let d = 0; d < delay; d += 500) {
            if (stopRequestedRef.current) throw new Error("任务已由用户停止");
            await new Promise(r => setTimeout(r, 500));
          }
        }
        
        let resultBase64 = "";

        if (selectedModel === 'gpt-image-2-all') {
          if (!currentApiKey) throw new Error("请先配置中转商 API Key");
          const baseUrl = proxyProvider === 'yinli' ? 'https://yinli.one' : 'https://api.vectorengine.ai';
          
          const fetchResponse = await fetch(`${baseUrl}/v1/images/generations`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${currentApiKey}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              model: selectedModel,
              prompt: `${basePrompt}\n[RID:${randomHash}]`,
              n: 1,
              size: "1024x1024",
              image: `data:${mimeType || 'image/png'};base64,${base64Data}`
            })
          });

          const data = await fetchResponse.json();
          console.log("GPT API RAW RESPONSE:", JSON.stringify(data).substring(0, 500));
          if (!fetchResponse.ok) {
             let errMsg = data.error?.message || "中转 API 生成失败";
             try {
               const parsed = JSON.parse(errMsg);
               if (parsed.error && parsed.error.message) {
                 errMsg = parsed.error.message;
               } else if (parsed.message) {
                 errMsg = parsed.message;
               }
             } catch (e) {
               // Not JSON, ignore
             }
             if (fetchResponse.status >= 400 && fetchResponse.status < 500 && fetchResponse.status !== 429) {
                 throw new Error(`[FATAL] ${errMsg}`);
             }
             throw new Error(errMsg);
          }
          
          if (data.data && data.data[0]) {
             if (data.data[0].b64_json) {
               resultBase64 = data.data[0].b64_json;
             } else if (data.data[0].url) {
               let imgUrl = data.data[0].url;
               const mdMatch = imgUrl.match(/!\[.*?\]\((.*?)\)/);
               if (mdMatch) imgUrl = mdMatch[1];

               imgUrl = imgUrl.trim();

               if (imgUrl.startsWith('data:image/')) {
                 resultBase64 = imgUrl.split(',')[1];
               } else {
                 const fetchAsBase64 = async (url: string): Promise<string> => {
                   const imgRes = await fetch(url);
                   if (!imgRes.ok) throw new Error("HTTP " + imgRes.status);
                   const imgBlob = await imgRes.blob();
                   return new Promise<string>((resolve) => {
                     const reader = new FileReader();
                     reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
                     reader.readAsDataURL(imgBlob);
                   });
                 };

                 try {
                   resultBase64 = await fetchAsBase64(imgUrl);
                 } catch (err: any) {
                   try {
                     const proxy1 = `https://corsproxy.io/?${encodeURIComponent(imgUrl)}`;
                     resultBase64 = await fetchAsBase64(proxy1);
                   } catch (proxyErr1: any) {
                     try {
                        const proxy2 = `https://api.allorigins.win/raw?url=${encodeURIComponent(imgUrl)}`;
                        resultBase64 = await fetchAsBase64(proxy2);
                     } catch (proxyErr2: any) {
                        try {
                          const proxy3 = `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(imgUrl)}`;
                          resultBase64 = await fetchAsBase64(proxy3);
                        } catch (proxyErr3: any) {
                          throw new Error(`[FATAL] 图片下载失败（尝试了直连和3种代理均失败）。原始URL: ${imgUrl}。请检查控制台网络错误。`);
                        }
                     }
                   }
                 }
               }

             }
          } else {
             throw new Error(`[FATAL] 未知响应格式: ${JSON.stringify(data).substring(0, 100)}`);
          }
        } else {
          const config: any = {
            imageConfig: {
              aspectRatio: "1:1"
            }
          };
          if (selectedModel === 'gemini-3.1-flash-image-preview') {
            config.imageConfig.imageSize = imageSize;
          }

          const response = await ai.models.generateContent({
            model: selectedModel,
            contents: {
              parts: [
                {
                  inlineData: {
                    data: base64Data,
                    mimeType: mimeType || "image/jpeg",
                  },
                },
                {
                  text: `${basePrompt}\n[RID:${randomHash}]`,
                },
              ],
            },
            config
          });

          for (const part of response.candidates?.[0]?.content?.parts || []) {
            if (part.inlineData) {
              resultBase64 = part.inlineData.data;
              break;
            }
          }
        }

        if (!resultBase64) throw new Error("API 未返回图像数据");
        if (resultBase64.startsWith('data:')) {
            return resultBase64.replace(/\s+/g, "");
        }
        return `data:image/jpeg;base64,${resultBase64.replace(/\s+/g, "")}`;
      } catch (e: any) {
        console.warn(`[Generation Attempt ${i}] Failed:`, e.message);
        const errorMsg = e.message || "生成失败";
        if (errorMsg.includes('[FATAL]') || errorMsg.includes('API Key') || errorMsg.includes('api_key') || errorMsg.includes('Unauthorized') || errorMsg.includes('过期') || errorMsg.includes('不足')) {
          throw new Error(errorMsg.replace('[FATAL] ', ''));
        }
        if (i === delays.length) {
          let finalMsg = errorMsg;
          if (finalMsg.toLowerCase().includes('quota') || finalMsg.includes('超额')) {
            finalMsg = "Gemini API 免费额度已耗尽或请求过于频繁。请稍等几分钟后再试，或减少单次生成的数量。";
          }
          throw new Error(finalMsg);
        }
      }
    }
  };

  const executeGenerationQueue = async (startIndex: number, currentSourceImages: any[], currentGenCounts: any, currentRes: string) => {
    setIsGenerating(true);
    stopRequestedRef.current = false;

    const taskList: any[] = [];
    currentSourceImages.forEach(img => {
      ['standard', 'pendant', 'scene', 'pendant_scene'].forEach(mode => {
        for (let i = 0; i < (currentGenCounts[mode] || 0); i++) taskList.push({ img, mode });
      });
    });

    if (startIndex >= taskList.length) {
       setIsGenerating(false);
       await clearAppState();
       return;
    }

    setTotalGenTasks(taskList.length);
    setCurrentGenTask(startIndex);
    setProgress(Math.round((startIndex / taskList.length) * 100));

    for (let i = startIndex; i < taskList.length; i++) {
      setCurrentGenTask(i + 1);
      if (stopRequestedRef.current) {
        setIsGenerating(false);
        setSubStatus('已停止渲染');
        break;
      }
      const task = taskList[i];
      setSubStatus(`深度渲染网络运转中 (${i + 1}/${taskList.length})...`);
      
      try {
        const url = await generateSingleImage(task.img.mimeType, task.img.base64Data, { genType: task.mode, resolution: currentRes }, null);
        const newItem = { id: generateUniqueId(), timestamp: Date.now(), url: url, sku: task.img.sku, sourceBase64: task.img.base64Data, settings: { genType: task.mode, resolution: currentRes } };
        
        setResults(prev => [newItem, ...prev]);
        setCurrentSessionResults(prev => [newItem, ...prev]);
        setStats(prev => ({ ...prev, totalGenerated: prev.totalGenerated + 1 }));
        await saveToDB(newItem);
      } catch (e: any) {
        if (e.message === "任务已由用户停止") break;
        addErrorLog(`[${task.mode}] ${task.img.name} 失败: ${e.message}`);
        failedCountRef.current += 1;
        setStats(prev => ({ ...prev, failedCount: failedCountRef.current }));
      }
      setProgress(Math.round(((i + 1) / taskList.length) * 100));
    }
    
    if (stopRequestedRef.current) {
        setIsGenerating(false);
        setSubStatus('已停止渲染');
    } else {
      setIsGenerating(false);
      setSubStatus('');
      await clearAppState(); 
      showNotify("所有产线任务已全自动执行完毕！");
    }
  };

  const handleGenerate = async () => {
    if (sourceImages.length === 0) return showNotify("请先上传图片", "warning");
    if (genCounts.standard === 0 && genCounts.pendant === 0 && genCounts.scene === 0 && genCounts.pendant_scene === 0) {
      return showNotify("请设置渲染策略", "warning");
    }
    
    failedCountRef.current = 0;
    setStats(prev => ({ ...prev, failedCount: 0 }));
    setCurrentSessionResults([]);
    setActiveTab('current');
    stopRequestedRef.current = false;
    
    if (!stopRequestedRef.current && (genCounts.standard > 0 || genCounts.pendant > 0 || genCounts.scene > 0 || genCounts.pendant_scene > 0)) {
      await executeGenerationQueue(0, sourceImages, genCounts, resolution);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = Array.from(e.target.files || []);
    files.forEach(file => {
      const reader = new FileReader();
      reader.onload = (ev: any) => {
        const img = new Image();
        img.onload = async () => {
          const canvas = document.createElement('canvas');
          const MAX_DIM = 1024;
          let width = img.width, height = img.height;
          if (width > height) { if (width > MAX_DIM) { height *= MAX_DIM / width; width = MAX_DIM; } }
          else { if (height > MAX_DIM) { width *= MAX_DIM / height; height = MAX_DIM; } }
          canvas.width = width; canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, width, height);
            ctx.drawImage(img, 0, 0, width, height);
          }
          const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
          const newItem = { id: generateUniqueId(), name: file.name, sku: file.name.split('.')[0], dataUrl, mimeType: 'image/jpeg', base64Data: dataUrl.split(',')[1], timestamp: Date.now() };
          
          setSourceImages(prev => [...prev, newItem]);
          await saveSourceImageToDB(newItem);
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  };

  const isToday = (timestamp: number) => {
    const date = new Date(timestamp);
    const today = new Date();
    return date.getDate() === today.getDate() &&
      date.getMonth() === today.getMonth() &&
      date.getFullYear() === today.getFullYear();
  };

  const filteredResults = results.filter(res => {
    const matchesSearch = !searchTerm || res.sku?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesTab = activeTab === 'current' ? isToday(res.timestamp) : true;
    
    if (!matchesSearch || !matchesTab) return false;
    
    if (genTypeFilter === 'strategy' && res.settings?.genType === 'group_photo') return false;
    if (genTypeFilter === 'group' && res.settings?.genType !== 'group_photo') return false;

    if (timeFilter === 'all') return true;
    const now = Date.now();
    const diff = now - res.timestamp;
    const oneDay = 24 * 60 * 60 * 1000;

    if (timeFilter === 'today') return diff < oneDay;
    if (timeFilter === 'week') return diff < oneDay * 7;
    if (timeFilter === 'month') return diff < oneDay * 30;
    return true;
  });

  const sortedResults = [...filteredResults].sort((a, b) => {
    if (sortBy === 'newest') return b.timestamp - a.timestamp;
    if (sortBy === 'oldest') return a.timestamp - b.timestamp;
    if (sortBy === 'sku') return (a.sku || '').localeCompare(b.sku || '');
    return 0;
  });

  const estimatedCount = sourceImages.length * (
    (Number(genCounts.standard) || 0) + 
    (Number(genCounts.pendant) || 0) + 
    (Number(genCounts.scene) || 0)
  );

  return (
    <div className="flex h-screen bg-ios-bg text-ios-text font-sans relative overflow-hidden">
      <AnimatePresence>
        {toast.show && (
          <motion.div
            initial={{ opacity: 0, y: -20, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: -20, x: '-50%' }}
            className={`fixed top-8 left-1/2 px-6 py-3 rounded-2xl shadow-ios z-[99999] flex items-center gap-3 glass border-black/5`}
          >
            {toast.type === 'success' && <CheckCircle2 size={18} className="text-apple-green" />}
            {toast.type === 'error' && <AlertCircle size={18} className="text-apple-red" />}
            {toast.type === 'warning' && <AlertCircle size={18} className="text-apple-warning" />}
            <span className="font-medium text-sm">{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showPromptZoom && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              className="absolute inset-0 bg-black/40 backdrop-blur-md"
              onClick={() => setShowPromptZoom(false)}
            />
            
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-2xl glass border border-black/5 shadow-ios-lg rounded-[2rem] overflow-hidden flex flex-col h-[70vh] bg-white/90 dark:!bg-black/95 backdrop-blur-3xl"
            >
              <div className="p-5 border-b border-black/5 dark:border-white/10 flex items-center justify-between shrink-0 bg-white/50 dark:bg-white/5">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-2xl bg-apple-purple text-white shadow-ios">
                    <Sparkles size={18} />
                  </div>
                  <h2 className="text-base font-bold text-ios-text tracking-tight">{useCustomPrompt ? '自定义场景提示词' : '默认场景提示词'}</h2>
                </div>
                <button 
                  onClick={() => setShowPromptZoom(false)}
                  className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-ios-text-secondary hover:text-ios-text transition-colors"
                >
                  <X size={20} />
                </button>
              </div>
              <div className="flex-1 px-8 py-6 flex flex-col font-mono text-[13px] leading-loose overflow-hidden relative">
                  <textarea 
                      value={useCustomPrompt ? customPromptText : defaultPromptText}
                      onChange={(e) => {
                        if (useCustomPrompt) setCustomPromptText(e.target.value);
                        else setDefaultPromptText(e.target.value);
                      }}
                      className="flex-1 w-full bg-transparent border-none resize-none outline-none text-ios-text dark:text-white custom-scrollbar text-[15px]"
                      placeholder="在这里编辑您的场景提示词..."
                  />
              </div>
              <div className="p-5 border-t border-black/5 dark:border-white/10 bg-black/5/50 dark:bg-white/5 flex justify-end gap-3 shrink-0">
                 <button onClick={() => {
                   if (useCustomPrompt) setCustomPromptText(SCENE_PROMPT_TEMPLATE);
                   else setDefaultPromptText(SCENE_PROMPT_TEMPLATE);
                 }} className="px-5 py-2.5 rounded-xl text-sm font-bold text-ios-text-secondary hover:text-ios-text dark:hover:text-white hover:bg-black/10 dark:hover:bg-white/10 transition-all">
                     恢复默认
                 </button>
                 <button onClick={() => setShowPromptZoom(false)} className="px-6 py-2.5 rounded-xl text-sm font-bold bg-apple-purple text-white hover:brightness-110 active:scale-95 transition-all shadow-ios">
                     完成编辑
                 </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Settings Modal */}
      <AnimatePresence>
        {showSettingsModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              className="absolute inset-0 bg-black/20 backdrop-blur-sm"
              onClick={() => setShowSettingsModal(false)}
            />
            
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 10 }}
              className="apple-card w-full max-w-md relative z-10 overflow-hidden shadow-ios-lg flex flex-col"
            >
              <div className="p-4 border-b border-black/5 flex items-center justify-between bg-black/5">
                <h2 className="text-sm font-semibold flex items-center gap-2">
                  <Settings size={16} className="text-apple-blue" />
                  平台配置
                </h2>
                <button onClick={() => setShowSettingsModal(false)} className="text-ios-text-secondary hover:text-ios-text p-1">
                  <X size={18} />
                </button>
              </div>

              <div className="p-5 space-y-5 overflow-y-auto max-h-[70vh] custom-scrollbar">
                {/* Account Section */}
                <div className="space-y-2 pb-4 border-b border-black/5 dark:border-white/10">
                  <label className="text-xs font-medium text-ios-text-secondary px-1">账号设置</label>
                  <div className="flex items-center justify-between p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/10">
                    {user ? (
                      <div className="flex items-center gap-3">
                        <img src={user.photoURL || `https://ui-avatars.com/api/?name=${user.email}`} alt="Avatar" className="w-10 h-10 rounded-full" />
                        <div>
                          <p className="text-sm font-semibold text-ios-text dark:text-white">{user.displayName || '已登录用户'}</p>
                          <p className="text-xs text-ios-text-secondary">{user.email}</p>
                        </div>
                      </div>
                    ) : (
                      <div className="text-sm font-medium text-ios-text-secondary">
                        未登录，数据仅保存在当前浏览器。<br/>
                        <span className="text-xs font-normal">若要跨设备保存配置，请登录。</span>
                      </div>
                    )}
                    <button
                      onClick={() => user ? logout() : loginWithGoogle()}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-ios ${
                        user 
                          ? 'bg-red-500/10 text-red-500 hover:bg-red-500/20' 
                          : 'bg-apple-blue text-white hover:brightness-110'
                      }`}
                    >
                      {user ? '退出登录' : '绑定账号'}
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-medium text-ios-text-secondary px-1">主题设置</label>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setUiTheme('system')}
                      className={`flex-1 py-3 justify-center flex items-center gap-2 rounded-xl text-xs font-semibold transition-all border ${
                        uiTheme === 'system'
                          ? 'bg-apple-blue border-apple-blue text-white shadow-ios'
                          : 'bg-black/5 border-black/5 text-ios-text-secondary hover:bg-black/5 dark:bg-white/10 dark:border-white/10 dark:text-ios-text/80 dark:hover:bg-white/20'
                      }`}
                    >
                      跟随系统
                    </button>
                    <button
                      onClick={() => setUiTheme('light')}
                      className={`flex-1 py-3 justify-center flex items-center gap-2 rounded-xl text-xs font-semibold transition-all border ${
                        uiTheme === 'light'
                          ? 'bg-apple-blue border-apple-blue text-white shadow-ios'
                          : 'bg-black/5 border-black/5 text-ios-text-secondary hover:bg-black/5 dark:bg-white/10 dark:border-white/10 dark:text-ios-text/80 dark:hover:bg-white/20'
                      }`}
                    >
                      浅色
                    </button>
                    <button
                      onClick={() => setUiTheme('dark')}
                      className={`flex-1 py-3 justify-center flex items-center gap-2 rounded-xl text-xs font-semibold transition-all border ${
                        uiTheme === 'dark'
                          ? 'bg-apple-blue border-apple-blue text-white shadow-ios'
                          : 'bg-black/5 border-black/5 text-ios-text-secondary hover:bg-black/5 dark:bg-white/10 dark:border-white/10 dark:text-ios-text/80 dark:hover:bg-white/20'
                      }`}
                    >
                      深色
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-medium text-ios-text-secondary px-1">生图模型</label>
                  <div className="flex flex-col gap-2 relative">
                    <button
                      onClick={() => handleModelChange('gemini-2.5-flash-image')}
                      className={`w-full text-left px-4 py-3 rounded-xl text-xs font-semibold transition-all border ${
                        selectedModel === 'gemini-2.5-flash-image'
                          ? 'bg-apple-blue border-apple-blue text-white shadow-ios'
                          : 'bg-black/5 border-black/5 text-ios-text-secondary hover:bg-black/5 dark:bg-white/10 dark:border-white/10 dark:text-ios-text/80 dark:hover:bg-white/20'
                      }`}
                    >
                      Gemini 2.5 Flash Image (免费)
                    </button>
                    <button
                      onClick={() => handleModelChange('gemini-3.1-flash-image-preview')}
                      className={`w-full text-left px-4 py-3 rounded-xl text-xs font-semibold transition-all border ${
                        selectedModel === 'gemini-3.1-flash-image-preview'
                          ? 'bg-apple-blue border-apple-blue text-white shadow-ios'
                          : 'bg-black/5 border-black/5 text-ios-text-secondary hover:bg-black/5 dark:bg-white/10 dark:border-white/10 dark:text-ios-text/80 dark:hover:bg-white/20'
                      }`}
                    >
                      Gemini 3.1 Flash Image Preview (中转)
                    </button>
                    <button
                      onClick={() => handleModelChange('gpt-image-2-all')}
                      className={`w-full text-left px-4 py-3 rounded-xl text-xs font-semibold transition-all border ${
                        selectedModel === 'gpt-image-2-all'
                          ? 'bg-apple-blue border-apple-blue text-white shadow-ios'
                          : 'bg-black/5 border-black/5 text-ios-text-secondary hover:bg-black/5 dark:bg-white/10 dark:border-white/10 dark:text-ios-text/80 dark:hover:bg-white/20'
                      }`}
                    >
                      GPT-Image-2-All (中转)
                    </button>
                  </div>
                </div>

                {(selectedModel === 'gemini-3.1-flash-image-preview' || selectedModel === 'gpt-image-2-all') && (
                  <div className="space-y-3 pt-4 border-t border-black/5">
                    <div className="space-y-2">
                      <label className="text-xs font-medium text-ios-text-secondary px-1">中转商</label>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setProxyProvider('vectorengine')}
                          className={`flex-1 py-2 rounded-xl text-xs font-semibold transition-all border ${
                            proxyProvider === 'vectorengine'
                              ? 'bg-apple-blue border-apple-blue text-white shadow-ios'
                              : 'bg-black/5 border-black/5 text-ios-text-secondary hover:bg-black/5 dark:bg-white/10 dark:border-white/10 dark:text-ios-text/80 dark:hover:bg-white/20'
                          }`}
                        >
                          VectorEngine
                        </button>
                        <button
                          onClick={() => setProxyProvider('yinli')}
                          className={`flex-1 py-2 rounded-xl text-xs font-semibold transition-all border ${
                            proxyProvider === 'yinli'
                              ? 'bg-apple-blue border-apple-blue text-white shadow-ios'
                              : 'bg-black/5 border-black/5 text-ios-text-secondary hover:bg-black/5 dark:bg-white/10 dark:border-white/10 dark:text-ios-text/80 dark:hover:bg-white/20'
                          }`}
                        >
                          Yinli
                        </button>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-medium text-ios-text-secondary px-1">
                        {selectedModel === 'gemini-3.1-flash-image-preview' ? 'Gemini 中转 API Key' : 'GPT 中转 API Key'}
                      </label>
                      <div className="relative">
                        <input
                          type={showApiKey ? "text" : "password"}
                          value={selectedModel === 'gemini-3.1-flash-image-preview' ? geminiProxyApiKey : gptProxyApiKey}
                          onChange={(e) => selectedModel === 'gemini-3.1-flash-image-preview' 
                            ? setGeminiProxyApiKey(e.target.value) 
                            : setGptProxyApiKey(e.target.value)}
                          placeholder="sk-..."
                          className="apple-input w-full pr-10"
                        />
                        <button
                          type="button"
                          onClick={() => setShowApiKey(!showApiKey)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-ios-text-secondary hover:text-ios-text transition-colors"
                        >
                          {showApiKey ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                      <p className="text-[10px] text-ios-text-secondary px-1">
                        当前接口地址: {proxyProvider === 'yinli' ? 'https://yinli.one' : 'https://api.vectorengine.ai'}
                      </p>
                    </div>
                  </div>
                )}
              </div>
              
              <div className="p-4 border-t border-black/5 bg-black/5 flex justify-between items-center">
                 <span className="text-[10px] font-mono text-ios-text-secondary/50">V4.0.0</span>
                 <button onClick={() => setShowSettingsModal(false)} className="apple-button-primary !py-2 !px-6 !text-xs">
                    完成
                 </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <main className="flex h-full w-full overflow-hidden p-4 gap-4">
        <motion.aside
          initial={false}
          animate={{ width: isSidebarCollapsed ? 80 : 320 }}
          className="flex flex-col h-full apple-card overflow-hidden shrink-0 relative z-20"
        >
          <div className="p-4 border-b border-black/5 flex items-center justify-between">
            {!isSidebarCollapsed && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex-1 flex items-center justify-between min-w-0"
              >
                <h2 className="text-sm font-semibold flex items-center gap-2 shrink-0 text-ios-text">
                  <ImageIcon size={16} className="text-apple-blue" />
                  素材库
                </h2>
                <div className="flex items-center gap-2">
                  {sourceImages.length > 0 && (
                    <button
                      onClick={handleClearSourceImages}
                      className="p-2 rounded-xl glass-dark hover:bg-apple-red/20 hover:text-apple-red transition-all text-ios-text-secondary"
                      title="清空素材"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                  <button
                    onClick={() => setShowSettingsModal(true)}
                    className="p-2 rounded-xl glass-dark hover:bg-black/10 hover:text-ios-text transition-all text-ios-text-secondary"
                    title="平台配置"
                  >
                    <Settings size={14} />
                  </button>
                </div>
              </motion.div>
            )}
            <button
              onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
              className={`p-2 rounded-xl text-ios-text-secondary hover:text-ios-text hover:bg-black/5 transition-colors ${isSidebarCollapsed ? 'mx-auto' : 'ml-2'}`}
            >
              {isSidebarCollapsed ? <Maximize2 size={18} /> : <Minimize2 size={18} />}
            </button>
          </div>

          {!isSidebarCollapsed && (
            <div className="flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar p-4 space-y-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold text-ios-text-secondary uppercase tracking-widest">素材列表</span>
                    <span className="text-[10px] font-bold text-white bg-apple-blue px-2.5 py-0.5 rounded-full shadow-md">{sourceImages.length}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative group/sort">
                      <button className="p-1.5 rounded-lg glass-dark hover:bg-black/5 dark:hover:bg-white/10 transition-all text-ios-text-secondary">
                        <Filter size={12} />
                      </button>
                      <div className="absolute right-0 top-full pt-2 w-32 z-50 opacity-0 pointer-events-none group-hover/sort:opacity-100 group-hover/sort:pointer-events-auto transition-all">
                        <div className="glass-dark border border-black/10 rounded-2xl shadow-ios p-1.5 backdrop-blur-3xl">
                          {[
                            { id: 'newest', label: '最新优先' },
                            { id: 'oldest', label: '最早优先' },
                            { id: 'sku', label: '按 SKU 排序' }
                          ].map(opt => (
                            <button
                              key={opt.id}
                              onClick={() => setSourceSortBy(opt.id)}
                              className={`w-full text-left px-3 py-2 text-[11px] rounded-xl transition-colors ${sourceSortBy === opt.id ? 'bg-apple-blue text-white' : 'hover:bg-black/5 text-ios-text-secondary'}`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="apple-button-primary !px-3 !py-1.5 !text-[11px] flex items-center gap-1.5"
                    >
                      <input type="file" ref={fileInputRef} className="hidden" multiple onChange={handleImageUpload} />
                      <Upload size={12} />
                      上传
                    </button>
                  </div>
                </div>
                <div 
                  className="space-y-2.5 max-h-[280px] overflow-y-auto custom-scrollbar pr-1 cursor-pointer"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <AnimatePresence mode="popLayout">
                    {[...sourceImages].sort((a, b) => {
                      if (sourceSortBy === 'newest') return b.timestamp - a.timestamp;
                      if (sourceSortBy === 'oldest') return a.timestamp - b.timestamp;
                      if (sourceSortBy === 'sku') return (a.sku || '').localeCompare(b.sku || '');
                      return 0;
                    }).map((img, index) => (
                      <motion.div
                        layout
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        key={img.id}
                        onClick={(e) => e.stopPropagation()}
                        className="glass-dark p-3 rounded-2xl border border-black/5 hover:border-black/10 transition-all group cursor-default"
                      >
                        <div className="flex gap-4">
                          <div className="relative shrink-0">
                            <BlobImage src={img.dataUrl} className="w-14 h-14 rounded-xl object-cover border border-black/10" alt="t" />
                            <div
                              className="absolute inset-0 rounded-xl opacity-0 group-hover:opacity-100 transition-all duration-300 flex items-center justify-center cursor-pointer shadow-ios"
                              onClick={() => setViewer({ isOpen: true, images: [{ url: img.dataUrl, sku: img.sku || img.name }], currentIndex: 0 })}
                            >
                              <div className="p-2 bg-white/80 dark:bg-black/80 backdrop-blur-md rounded-full text-ios-text dark:text-white shadow-sm border border-black/5 dark:border-white/10">
                                <ZoomIn size={16} />
                              </div>
                            </div>
                          </div>
                          <div className="flex-1 min-w-0 flex flex-col justify-center">
                            <input
                              type="text"
                              value={img.sku}
                              onChange={(e) => updateSourceImage(img.id, 'sku', e.target.value)}
                              className="bg-transparent border-none p-0 text-sm font-medium text-ios-text placeholder:text-ios-text-secondary/60 focus:ring-0 mb-1"
                              placeholder="输入 SKU 名称..."
                            />
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] text-ios-text-secondary truncate block max-w-[120px]" title={img.name}>{img.name}</span>
                              <button
                                onClick={() => handleRemoveSourceImage(img.id)}
                                className="text-ios-text-secondary/40 hover:text-apple-red transition-colors p-1"
                              >
                                <X size={14} />
                              </button>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                  {sourceImages.length === 0 && (
                    <div className="text-center py-10 border border-dashed border-black/10 rounded-3xl text-[12px] text-ios-text-secondary hover:bg-black/5 transition-colors">
                      请上传产品素材开始渲染
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <div 
                  className="flex items-center justify-between px-1 cursor-pointer hover:bg-black/5 py-1 rounded-lg transition-colors group"
                  onClick={() => setIsStrategyExpanded(!isStrategyExpanded)}
                >
                  <div className="flex items-center gap-2">
                    <Layers size={14} className="text-ios-text-secondary group-hover:text-ios-text transition-colors" />
                    <span className="text-[11px] font-medium text-ios-text-secondary uppercase tracking-wider group-hover:text-ios-text transition-colors">渲染策略</span>
                  </div>
                  <motion.div
                    animate={{ rotate: isStrategyExpanded ? 0 : -90 }}
                    transition={{ duration: 0.2 }}
                  >
                    <ChevronDown size={14} className="text-ios-text-secondary group-hover:text-ios-text transition-colors" />
                  </motion.div>
                </div>

                <AnimatePresence>
                  {isStrategyExpanded && (
                    <motion.div 
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="space-y-2.5 overflow-hidden"
                    >
                      {[
                        { mode: 'standard', label: '白底图', icon: Box },
                        { mode: 'pendant', label: '吊饰白底', icon: Search },
                        genCounts.pendant > 0 
                          ? { mode: 'pendant_scene', label: '吊饰场景', icon: Camera }
                          : { mode: 'scene', label: '场景图', icon: Camera }
                      ].map((item: any) => (
                        <div key={item.mode} className="glass-dark px-4 py-3 rounded-2xl flex items-center justify-between border border-black/5">
                          <div className="flex items-center gap-3">
                            <div className="p-2 rounded-xl bg-black/5 text-ios-text-secondary">
                              <item.icon size={16} />
                            </div>
                            <h3 className="text-sm font-medium text-ios-text">{item.label}</h3>
                          </div>
                          
                          <div className="flex items-center gap-1 bg-black/5 rounded-xl p-1 border border-black/5">
                            <button 
                              onClick={() => updateCount(item.mode, Math.max(0, (genCounts as any)[item.mode] - 1))}
                              className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-black/10 text-ios-text-secondary transition-colors"
                            >
                              <Minus size={14}/>
                            </button>
                            <input
                              type="number"
                              value={(genCounts as any)[item.mode]}
                              onChange={(e) => updateCount(item.mode, e.target.value)}
                              className="w-10 bg-transparent text-center text-sm font-bold border-none focus:ring-0 p-0 text-ios-text [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            />
                            <button 
                              onClick={() => updateCount(item.mode, (genCounts as any)[item.mode] + 1)}
                              className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-black/10 text-ios-text-secondary transition-colors"
                            >
                              <Plus size={14}/>
                            </button>
                          </div>
                        </div>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <Sparkles size={14} className="text-ios-text-secondary" />
                    <span className="text-[11px] font-medium text-ios-text-secondary uppercase tracking-wider">场景提示词</span>
                  </div>
                </div>
                
                <div className="space-y-2.5">
                  <div className="flex gap-2">
                    <button
                      onClick={() => setUseCustomPrompt(false)}
                      className={`flex-1 py-1.5 text-[11px] font-semibold rounded-xl border transition-all ${!useCustomPrompt ? 'bg-apple-blue border-apple-blue text-white shadow-ios' : 'bg-black/5 border-black/5 text-ios-text-secondary hover:bg-black/10 dark:bg-white/5 dark:border-white/5 dark:hover:bg-white/10'}`}
                    >
                      默认
                    </button>
                    <button
                      onClick={() => setUseCustomPrompt(true)}
                      className={`flex-1 py-1.5 text-[11px] font-semibold rounded-xl border transition-all ${useCustomPrompt ? 'bg-apple-blue border-apple-blue text-white shadow-ios' : 'bg-black/5 border-black/5 text-ios-text-secondary hover:bg-black/10 dark:bg-white/5 dark:border-white/5 dark:hover:bg-white/10'}`}
                    >
                      自定义
                    </button>
                  </div>

                  <div className="space-y-2 overflow-hidden block">
                    <div className="relative">
                      <textarea
                        value={useCustomPrompt ? customPromptText : defaultPromptText}
                        onChange={(e) => {
                          if (useCustomPrompt) setCustomPromptText(e.target.value);
                          else setDefaultPromptText(e.target.value);
                        }}
                        placeholder="编辑场景提示词..."
                        className="apple-input w-full h-24 resize-none text-[11px] font-mono leading-relaxed pb-8 text-ios-text dark:text-white"
                      />
                      <div className="absolute bottom-2 right-2 flex gap-1">
                        <button onClick={() => {
                          if (useCustomPrompt) setCustomPromptText(SCENE_PROMPT_TEMPLATE);
                          else setDefaultPromptText(SCENE_PROMPT_TEMPLATE);
                        }} className="p-1.5 rounded-lg bg-black/5 hover:bg-black/10 text-ios-text-secondary transition-colors" title="恢复默认">
                           <RefreshCw size={12} />
                        </button>
                        <button onClick={() => setShowPromptZoom(true)} className="p-1.5 rounded-lg bg-black/5 hover:bg-black/10 text-ios-text-secondary transition-colors" title="放大查看">
                           <Maximize2 size={12} />
                        </button>
                      </div>
                    </div>
              
                    <div className="flex bg-black/5 p-1 rounded-xl">
                        <button onClick={handleSavePromptToHistory} className="flex-1 py-1.5 text-xs text-ios-text-secondary hover:bg-apple-blue hover:text-white rounded-lg transition-colors font-medium">保存记忆</button>
                        <button onClick={() => setShowPromptHistory(!showPromptHistory)} className={`flex-1 py-1.5 text-xs rounded-lg transition-colors font-medium ${showPromptHistory ? 'bg-black/10 text-ios-text' : 'text-ios-text-secondary hover:bg-black/10'}`}>查看历史</button>
                    </div>
                    
                    {showPromptHistory && promptHistory.length > 0 && (
                        <div className="mt-2 space-y-2 max-h-40 overflow-y-auto custom-scrollbar pr-1">
                            {promptHistory.map(h => (
                                <div key={h.id} className="relative group bg-white dark:bg-black/20 border border-black/5 p-2 rounded-xl text-[10px] text-ios-text-secondary leading-snug cursor-pointer hover:border-black/10 transition-colors" onClick={() => handleUseHistoryPrompt(h.prompt)}>
                                    <div className="flex justify-between items-center mb-1">
                                        <input 
                                          type="text" 
                                          value={h.name || new Date(h.timestamp).toLocaleDateString()} 
                                          onChange={(e) => handleUpdatePromptHistoryName(h.id, e.target.value)}
                                          onClick={(e) => e.stopPropagation()}
                                          className="font-bold text-apple-blue bg-transparent border-none p-0 focus:ring-0 w-[140px] text-[10px] truncate"
                                          placeholder="未命名提示词"
                                        />
                                        <button onClick={(e) => handleDeletePromptHistory(h.id, e)} className="opacity-0 group-hover:opacity-100 p-1 text-apple-red hover:bg-apple-red/10 rounded-md transition-all">
                                            <Trash2 size={12}/>
                                        </button>
                                    </div>
                                    <p className="line-clamp-2">{h.prompt}</p>
                                </div>
                            ))}
                        </div>
                    )}
                    {showPromptHistory && promptHistory.length === 0 && (
                        <div className="py-4 text-center text-[10px] text-ios-text-secondary border border-dashed border-black/5 rounded-xl">
                            暂无记忆历史
                        </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {!isSidebarCollapsed && (
            <div className="p-5 border-t border-black/5 bg-black/5 backdrop-blur-xl">
              <button
                onClick={isGenerating ? () => {
                  stopRequestedRef.current = true;
                  // Don't set isGenerating false here, let the loop handle it
                  showNotify("正在请求停止渲染队列...", "warning");
                } : handleGenerate}
                className={`w-full py-4 rounded-2xl font-bold text-sm transition-all flex items-center justify-center gap-3 shadow-ios ${
                  isGenerating
                    ? 'bg-apple-red text-white hover:brightness-110 active:scale-[0.98]'
                    : 'bg-apple-blue text-white hover:brightness-110 active:scale-[0.98]'
                }`}
              >
                {isGenerating ? (
                  <>
                    <X size={18} />
                    <span>停止生成</span>
                  </>
                ) : (
                  <>
                    <Play size={18} className="fill-current" />
                    <span>开始生成</span>
                  </>
                )}
              </button>
            </div>
          )}
        </motion.aside>

        <section className="flex-1 flex flex-col h-full apple-card overflow-hidden relative z-10">
          <div className="p-5 border-b border-black/5 flex items-center justify-between bg-black/5 backdrop-blur-md relative z-50">
            <div className="flex items-center gap-6">
              <div className="flex bg-black/5 p-1 rounded-2xl border border-black/5">
                {[
                  { id: 'current', label: '成品' },
                  { id: 'history', label: '历史' }
                ].map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      activeTab === tab.id 
                        ? 'bg-apple-blue text-white shadow-ios' 
                        : 'text-ios-text-secondary hover:text-ios-text'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ios-text-secondary" size={16} />
                <input
                  type="text"
                  placeholder="搜索 SKU..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="apple-input !pl-10 !py-2 !w-40 !text-sm !rounded-2xl"
                />
              </div>

              <div className="relative">
                <Filter className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ios-text-secondary pointer-events-none" size={14} />
                <select
                  value={genTypeFilter}
                  onChange={(e) => setGenTypeFilter(e.target.value as any)}
                  className="apple-input !pl-10 !pr-8 !py-2 !w-32 !text-[11px] !font-bold !rounded-2xl appearance-none cursor-pointer bg-black/5 dark:bg-[#1C1C1E] border-black/5 dark:border-white/10 text-ios-text hover:bg-black/10 dark:hover:bg-[#2C2C2E] transition-all focus:ring-2 focus:ring-apple-blue"
                >
                  <option value="all" className="bg-ios-bg text-ios-text">全部</option>
                  <option value="strategy" className="bg-ios-bg text-ios-text">渲染策略</option>
                  <option value="group" className="bg-ios-bg text-ios-text">合照</option>
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-ios-text-secondary pointer-events-none" size={12} />
              </div>

              <div className="relative">
                <button 
                  onClick={() => setIsLogOpen(!isLogOpen)}
                  className={`p-2 rounded-xl transition-all border flex items-center gap-2 px-3 ${isLogOpen ? 'bg-apple-blue border-apple-blue text-white shadow-ios' : 'bg-black/5 border-black/5 text-ios-text-secondary hover:text-ios-text'}`}
                  title="状态与日志"
                >
                  <BarChart3 size={18} className={isLogOpen ? 'text-white' : 'text-ios-text-secondary'} />
                  <span className={`text-[10px] font-bold uppercase tracking-wider ${isLogOpen ? 'text-white' : 'text-ios-text-secondary'}`}>状态</span>
                </button>
                
                <AnimatePresence>
                  {isLogOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      className="absolute right-0 top-full mt-3 w-80 bg-white dark:bg-gray-900 border border-black/10 dark:border-white/10 rounded-3xl shadow-ios-lg z-[60] overflow-hidden"
                    >
                      <div className="p-5 border-b border-black/5 bg-black/5">
                        <h3 className="text-sm font-bold text-ios-text flex items-center gap-2">
                          <Info size={16} className="text-apple-blue" />
                          运行状态
                        </h3>
                      </div>
                      
                      <div className="p-5 space-y-6">
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1">
                            <span className="text-[10px] font-bold text-ios-text-secondary uppercase tracking-widest">预计生成</span>
                            <p className="text-xl font-black text-ios-text">{estimatedCount}</p>
                          </div>
                          <div className="space-y-1">
                            <span className="text-[10px] font-bold text-ios-text-secondary uppercase tracking-widest">实际生成</span>
                            <p className="text-xl font-black text-apple-blue">{stats.totalGenerated}</p>
                          </div>
                          <div className="space-y-1">
                            <span className="text-[10px] font-bold text-ios-text-secondary uppercase tracking-widest">失败任务</span>
                            <p className="text-xl font-black text-apple-red">{stats.failedCount}</p>
                          </div>
                          <div className="space-y-1">
                            <span className="text-[10px] font-bold text-ios-text-secondary uppercase tracking-widest">队列状态</span>
                            <p className="text-sm font-bold text-apple-green">{isGenerating ? '处理中' : '空闲'}</p>
                          </div>
                        </div>

                        <div className="space-y-3">
                          <span className="text-[10px] font-bold text-ios-text-secondary uppercase tracking-widest">错误日志 (最近50条)</span>
                          <div className="max-h-40 overflow-y-auto custom-scrollbar space-y-2 pr-2">
                            {errorLogs.length > 0 ? errorLogs.map((log, i) => (
                              <div key={i} className="text-[10px] font-mono p-2 rounded-lg bg-black/5 border border-black/5 text-apple-red/90">
                                <span className="text-ios-text-secondary mr-2">[{log.time}]</span>
                                {log.msg}
                              </div>
                            )) : (
                              <p className="text-[10px] text-ios-text-secondary text-center py-4 bg-black/5 rounded-xl border border-black/5">暂无错误日志</p>
                            )}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="flex glass-dark rounded-2xl p-1 border border-black/10">
                <button
                  onClick={toggleSelectAll}
                  className={`px-4 py-1.5 rounded-xl text-[11px] font-bold transition-all ${
                    selectedIds.size === results.length && results.length > 0
                      ? 'bg-apple-blue text-white shadow-ios'
                      : 'text-ios-text-secondary hover:text-ios-text'
                  }`}
                >
                  {selectedIds.size === results.length && results.length > 0 ? '取消全选' : '全选'}
                </button>
              </div>

              <div className="h-6 w-px bg-black/10"></div>

              <div className="flex items-center gap-3">
                <AnimatePresence>
                  {selectedIds.size > 0 && (
                    <motion.button
                      initial={{ opacity: 0, scale: 0.9, x: 20 }}
                      animate={{ opacity: 1, scale: 1, x: 0 }}
                      exit={{ opacity: 0, scale: 0.9, x: 20 }}
                      onClick={handleDeleteSelected}
                      className="flex items-center gap-2 px-4 py-2 text-xs rounded-2xl transition-all bg-apple-red/10 text-apple-red border border-apple-red/30 hover:bg-apple-red hover:text-white font-bold shadow-ios"
                    >
                      <Trash2 size={16} />
                      <span>删除 ({selectedIds.size})</span>
                    </motion.button>
                  )}
                </AnimatePresence>

                <button
                  onClick={handleBatchDownload}
                  disabled={isExporting || results.length === 0}
                  className={`flex items-center gap-2 px-5 py-2 text-xs rounded-2xl transition-all font-bold shadow-ios ${
                    selectedIds.size > 0 
                      ? 'bg-apple-blue text-white hover:brightness-110 active:scale-95' 
                      : 'bg-black/5 text-ios-text-secondary border border-black/5 cursor-not-allowed'
                  }`}
                >
                  {isExporting ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} className={selectedIds.size > 0 ? 'text-white' : 'text-ios-text-secondary'} />}
                  <span className={selectedIds.size > 0 ? 'text-white' : 'text-ios-text-secondary'}>{isExporting ? '打包中...' : `导出选中 (${selectedIds.size})`}</span>
                </button>
                <button
                  onClick={handleSaveToDrive}
                  title="保存到 Google Drive"
                  disabled={isExporting || results.length === 0}
                  className={`flex items-center gap-2 px-4 py-2 text-xs rounded-2xl transition-all font-bold shadow-ios ${
                    selectedIds.size > 0 
                      ? 'bg-ios-bg text-apple-blue border border-apple-blue/20 hover:bg-apple-blue/10 active:scale-95' 
                      : 'bg-black/5 text-ios-text-secondary border border-black/5 cursor-not-allowed'
                  }`}
                >
                  <Cloud size={16} className={selectedIds.size > 0 ? 'text-apple-blue' : 'text-ios-text-secondary'} />
                  <span className="hidden sm:inline">存云盘</span>
                </button>
              </div>
            </div>
          </div>


          <div className="flex-1 overflow-y-auto custom-scrollbar p-6">
            <AnimatePresence mode="popLayout">
              {sortedResults.length > 0 ? (
                <motion.div
                  layout
                  className={viewMode === 'grid' 
                    ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-8" 
                    : "space-y-4"
                  }
                >
                  {sortedResults.map((res, idx) => (
                    <motion.div
                      layout
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      transition={{ delay: idx * 0.02 }}
                      key={res.id}
                      onClick={() => toggleSelection(res.id)}
                      className={`group relative apple-card overflow-hidden transition-all hover:shadow-ios-lg cursor-pointer ${
                        selectedIds.has(res.id) ? 'ring-2 ring-apple-blue ring-offset-2 ring-offset-ios-bg' : ''
                      } ${viewMode === 'list' ? 'flex items-center p-3 gap-4' : ''}`}
                    >
                      <div className={viewMode === 'grid' ? "aspect-square relative overflow-hidden" : "w-20 h-20 relative shrink-0 overflow-hidden rounded-xl"}>
                        <BlobImage
                          src={res.url}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                          alt={res.sku}
                          loading="lazy"
                        />
                        <div className="absolute inset-0 opacity-0 group-hover:opacity-100 z-20 transition-all duration-300 flex items-center justify-center gap-6 pointer-events-none">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setViewer({ isOpen: true, images: sortedResults.map(r => ({ url: r.url, sku: r.sku, id: r.id })), currentIndex: idx });
                            }}
                            className="p-3 rounded-full bg-white/90 dark:bg-black/80 backdrop-blur-md border border-black/5 dark:border-white/10 text-ios-text dark:text-white hover:bg-white dark:hover:bg-black transition-all shadow-ios hover:scale-110 active:scale-95 pointer-events-auto"
                          >
                            <ZoomIn size={22} />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteImage(res.id);
                            }}
                            className="p-3 rounded-full bg-white/90 dark:bg-black/80 backdrop-blur-md border border-black/5 dark:border-white/10 text-apple-red hover:bg-apple-red hover:text-white hover:border-apple-red dark:hover:border-apple-red transition-all shadow-ios hover:scale-110 active:scale-95 pointer-events-auto"
                          >
                            <Trash2 size={22} />
                          </button>
                        </div>
                        
                        <div 
                          className={`absolute top-3 left-3 z-10 transition-all ${selectedIds.has(res.id) ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
                          onClick={(e) => { e.stopPropagation(); toggleSelection(res.id); }}
                        >
                          <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${
                            selectedIds.has(res.id) ? 'bg-apple-blue border-apple-blue' : 'bg-white/40 border-black/20'
                          }`}>
                            {selectedIds.has(res.id) && <Check size={14} className="text-white" strokeWidth={3} />}
                          </div>
                        </div>
                      </div>

                      <div className={viewMode === 'grid' ? "p-4 space-y-1.5" : "flex-1 min-w-0"}>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-bold truncate text-ios-text" title={res.sku}>{res.sku}</h3>
                          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-ios-text-secondary border border-black/5 dark:border-white/10">
                            {res.resolution}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <p className="text-[11px] text-ios-text-secondary font-medium">{new Date(res.timestamp).toLocaleString()}</p>
                          {viewMode === 'list' && (
                            <div className="flex items-center gap-4">
                               <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setViewer({ isOpen: true, images: sortedResults.map(r => ({ url: r.url, sku: r.sku, id: r.id })), currentIndex: idx });
                                }}
                                className="p-2.5 rounded-xl hover:bg-black/5 text-ios-text-secondary hover:text-ios-text transition-colors"
                              >
                                <ZoomIn size={18} />
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteImage(res.id);
                                }}
                                className="p-2.5 rounded-xl hover:bg-apple-red/20 text-apple-red/80 hover:text-apple-red transition-colors"
                              >
                                <Trash2 size={18} />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </motion.div>
              ) : (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="h-full flex flex-col items-center justify-center text-center space-y-6"
                >
                  <div className="w-24 h-24 rounded-[2rem] bg-black/5 dark:bg-white/5 flex items-center justify-center text-ios-text-secondary/20 dark:text-ios-text-secondary/40 border border-black/5 dark:border-white/10">
                    <ImageIcon size={48} strokeWidth={1} />
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-xl font-bold text-ios-text">暂无渲染结果</h3>
                    <p className="text-sm text-ios-text-secondary max-w-xs mx-auto">
                      上传产品素材并配置渲染策略，开始生成您的高质量产品图。
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <AnimatePresence>
            {isGenerating && activeTab === 'current' && (
              <motion.div
                initial={{ opacity: 0, y: 20, scale: 0.95, x: '-50%' }}
                animate={{ opacity: 1, y: 0, scale: 1, x: '-50%' }}
                exit={{ opacity: 0, y: 20, scale: 0.95, x: '-50%' }}
                className="absolute bottom-6 left-1/2 z-[60] flex items-center justify-center pointer-events-none"
              >
                <div className="glass px-5 py-4 border border-black/5 dark:border-white/10 shadow-ios lg:shadow-ios-lg rounded-[1.5rem] flex items-center gap-4 pointer-events-auto w-max max-w-[320px]">
                  <div className="p-2.5 rounded-xl bg-apple-blue/10 text-apple-blue shrink-0">
                    <Loader2 size={18} className="animate-spin" />
                  </div>
                  <div className="flex flex-col min-w-[140px]">
                    <div className="flex items-center justify-between gap-3 mb-1">
                       <span className="text-[13px] font-bold text-ios-text tracking-tight">图片生成中</span>
                       <span className="text-[11px] font-mono font-medium tracking-tight text-ios-text-secondary">{currentGenTask}/{totalGenTasks}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-black/5 dark:bg-white/10 rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${progress}%` }}
                          className="h-full bg-apple-blue transition-all duration-300 rounded-full"
                        />
                      </div>
                      <span className="text-[10px] font-black text-ios-text font-mono shrink-0 w-8 text-right">{progress}%</span>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      </main>

      <AnimatePresence>
        {viewer.isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-xl p-4 md:p-6"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative w-full h-full flex flex-col"
            >
              <div className="flex-none p-4 flex items-center justify-between z-20">
                <div className="flex flex-col">
                  <h3 className="text-lg font-bold text-white">{viewer.images[viewer.currentIndex]?.sku}</h3>
                  <p className="text-xs text-white/70">图片 {viewer.currentIndex + 1} / {viewer.images.length}</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <button
                      onClick={() => setShowRefineInput(!showRefineInput)}
                      className={`p-3 rounded-full transition-all flex items-center gap-2 font-bold text-xs border ${
                        showRefineInput
                          ? 'bg-apple-purple border-apple-purple text-white shadow-ios'
                          : 'bg-white/10 backdrop-blur-md border-white/10 text-white hover:bg-white/20'
                      }`}
                      title="优化渲染"
                    >
                      <Sparkles size={18} />
                      <span>优化</span>
                    </button>
                    
                    <AnimatePresence>
                      {showRefineInput && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.9, y: 10 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.9, y: 10 }}
                          className="absolute right-0 top-full mt-3 w-72 glass p-4 rounded-3xl shadow-ios-lg z-[70] border border-black/10 dark:border-white/10"
                        >
                          <p className="text-[10px] font-bold text-ios-text-secondary uppercase tracking-widest mb-3">输入优化指令 (例如: 让阴影更自然)</p>
                          <textarea
                            value={refineText}
                            onChange={(e) => setRefineText(e.target.value)}
                            placeholder="描述你想要改进的地方..."
                            className="w-full h-24 bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/5 rounded-2xl p-3 text-xs text-ios-text placeholder:text-ios-text-secondary focus:outline-none focus:ring-2 focus:ring-apple-blue transition-all resize-none mb-3"
                          />
                          <div className="flex gap-2">
                            <button
                              onClick={() => setShowRefineInput(false)}
                              className="flex-1 py-2 rounded-xl bg-black/5 text-ios-text-secondary text-[10px] font-bold hover:bg-black/10 transition-all"
                            >
                              取消
                            </button>
                            <button
                              onClick={() => {
                                if (refineText.trim()) {
                                  handleRefine(viewer.images[viewer.currentIndex], refineText);
                                  setShowRefineInput(false);
                                  setRefineText('');
                                }
                              }}
                              disabled={!refineText.trim() || isGenerating}
                              className="flex-2 py-2 rounded-xl bg-apple-blue text-white text-[10px] font-bold hover:brightness-110 transition-all disabled:opacity-50"
                            >
                              立即优化
                            </button>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      const currentImage = viewer.images[viewer.currentIndex];
                      toggleSelection(currentImage.id);
                    }}
                    className={`p-3 rounded-full transition-all flex items-center gap-2 font-bold text-xs border ${
                      selectedIds.has(viewer.images[viewer.currentIndex]?.id)
                        ? 'bg-apple-blue border-apple-blue text-white shadow-ios'
                        : 'bg-white/10 backdrop-blur-md border-white/10 text-white hover:bg-white/20'
                    }`}
                  >
                    {selectedIds.has(viewer.images[viewer.currentIndex]?.id) ? <Check size={18} strokeWidth={3} /> : <div className="w-[18px] h-[18px] rounded-full border-2 border-white/20" />}
                    <span>{selectedIds.has(viewer.images[viewer.currentIndex]?.id) ? '已选中' : '选择'}</span>
                  </button>
                  <button
                    onClick={() => {
                      const link = document.createElement('a');
                      link.href = viewer.images[viewer.currentIndex].url;
                      link.download = `${viewer.images[viewer.currentIndex].sku}.png`;
                      link.click();
                    }}
                    className="p-3 rounded-full bg-white/10 hover:bg-white/20 text-white transition-all"
                  >
                    <Download size={20} />
                  </button>
                  <button
                    onClick={() => {
                      const currentImage = viewer.images[viewer.currentIndex];
                      handleDeleteImage(currentImage.id);
                      const newImages = viewer.images.filter((_, i) => i !== viewer.currentIndex);
                      if (newImages.length === 0) {
                        setViewer({ isOpen: false, images: [], currentIndex: 0, zoom: 1 });
                      } else {
                        setViewer({
                          ...viewer,
                          images: newImages,
                          currentIndex: Math.min(viewer.currentIndex, newImages.length - 1),
                          zoom: 1
                        });
                      }
                    }}
                    className="p-3 rounded-full bg-apple-red/10 hover:bg-apple-red text-apple-red transition-all"
                  >
                    <Trash2 size={20} />
                  </button>
                  <button
                    onClick={() => setViewer({ isOpen: false, images: [], currentIndex: 0, zoom: 1 })}
                    className="p-3 rounded-full bg-white/10 hover:bg-white/20 text-white transition-all"
                  >
                    <X size={20} />
                  </button>
                </div>
              </div>

              <div className="flex-1 flex flex-row min-h-0 relative z-10">
                <div className="w-28 shrink-0 flex flex-col gap-3 overflow-y-auto custom-scrollbar px-4 pb-6">
                  {viewer.images.map((img: any, i: number) => (
                    <button
                      key={i}
                      onClick={() => setViewer({ ...viewer, currentIndex: i, zoom: 1 })}
                      className={`shrink-0 w-full aspect-square rounded-xl overflow-hidden border-2 transition-all relative ${
                        viewer.currentIndex === i ? 'border-apple-blue scale-105 shadow-ios' : 'border-transparent opacity-50 hover:opacity-100'
                      }`}
                    >
                      <BlobImage src={img.url} className="w-full h-full object-cover" alt="缩略图" />
                      {selectedIds.has(img.id) && (
                        <div className="absolute inset-0 bg-apple-blue/20 flex items-center justify-center">
                          <Check size={20} className="text-white" strokeWidth={3} />
                        </div>
                      )}
                    </button>
                  ))}
                </div>

                <div className="flex-1 relative flex items-center justify-center group overflow-hidden">
                  <button
                    onClick={() => setViewer({ ...viewer, currentIndex: (viewer.currentIndex - 1 + viewer.images.length) % viewer.images.length, zoom: 1 })}
                    className="absolute left-4 p-4 rounded-full bg-white/10 hover:bg-white/20 text-white opacity-0 group-hover:opacity-100 transition-all z-20"
                  >
                    <ChevronLeft size={32} />
                  </button>

                  <div 
                    className="w-full h-full overflow-hidden flex items-center justify-center cursor-grab active:cursor-grabbing p-2"
                    onWheel={(e) => {
                      if (e.deltaY < 0) {
                        setViewer({ ...viewer, zoom: Math.min((viewer.zoom || 1) + 0.25, 5) });
                      } else {
                        setViewer({ ...viewer, zoom: Math.max((viewer.zoom || 1) - 0.25, 0.5) });
                      }
                    }}
                  >
                    <motion.img
                      key={viewer.currentIndex}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1, scale: viewer.zoom || 1 }}
                      drag
                      dragConstraints={{ left: -2000, right: 2000, top: -2000, bottom: 2000 }}
                      src={viewer.images[viewer.currentIndex].url}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleSelection(viewer.images[viewer.currentIndex].id);
                      }}
                      className={`max-w-full max-h-full object-contain shadow-ios-lg rounded-2xl cursor-pointer bg-white ${
                        selectedIds.has(viewer.images[viewer.currentIndex]?.id) ? 'ring-4 ring-apple-blue ring-offset-8 ring-offset-black/50' : ''
                      }`}
                      alt="预览图"
                    />
                  </div>

                  <button
                    onClick={() => setViewer({ ...viewer, currentIndex: (viewer.currentIndex + 1) % viewer.images.length, zoom: 1 })}
                    className="absolute right-4 p-4 rounded-full bg-white/10 hover:bg-white/20 text-white opacity-0 group-hover:opacity-100 transition-all z-20"
                  >
                    <ChevronRight size={32} />
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
};

export default App;
