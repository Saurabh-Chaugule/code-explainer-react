'use client'; // THE FIX IS THIS LINE

import { useState, useEffect, useRef } from 'react';
import Script from 'next/script';

// --- Monaco Editor Component ---
const MonacoEditor = ({ code, setCode, language, theme }) => {
    const editorRef = useRef(null);

    // Effect to initialize the editor
    useEffect(() => {
        // Function to initialize the editor
        const initEditor = () => {
            if (window.monaco && document.getElementById('editor-container') && !editorRef.current) {
                const editorInstance = window.monaco.editor.create(document.getElementById('editor-container'), {
                    value: code,
                    language: 'javascript',
                    theme: 'vs-dark', // Default theme
                    automaticLayout: true,
                    minimap: { enabled: false }
                });

                // Update the state when the editor content changes
                editorInstance.onDidChangeModelContent(() => {
                    const currentValue = editorInstance.getValue();
                    if (currentValue !== code) {
                        setCode(currentValue);
                    }
                });
                
                editorRef.current = editorInstance;
                // Apply the initial theme once the editor is created
                applyThemeToEditor(theme);
            }
        };

        // Helper to apply theme to editor
        const applyThemeToEditor = (currentTheme) => {
            if (editorRef.current) {
                 window.monaco.editor.setTheme(currentTheme === 'light' ? 'vs-light' : 'vs-dark');
            }
        }

        // Check if the Monaco loader script is ready
        if (!window.monaco) {
            // If not, wait for it to be ready
            const script = document.querySelector('script[src*="loader.min.js"]');
            script.addEventListener('load', initEditor);
        } else {
            // If it's already ready, initialize immediately
            initEditor();
        }

        // Cleanup on unmount
        return () => {
            editorRef.current?.dispose();
            editorRef.current = null;
        };
    }, []); // This effect runs only once when the component mounts

    // Effect to update language
    useEffect(() => {
        if (editorRef.current) {
            window.monaco.editor.setModelLanguage(editorRef.current.getModel(), language);
        }
    }, [language]);

    // Effect to update theme
    useEffect(() => {
        if (editorRef.current) {
            window.monaco.editor.setTheme(theme === 'light' ? 'vs-light' : 'vs-dark');
        }
    }, [theme]);


    return <div id="editor-container" className="shadow-lg h-96 border border-gray-300 dark:border-gray-700 rounded-lg"></div>;
};


// --- Main Page Component ---
export default function HomePage() {
    const [code, setCode] = useState('// Welcome to the AI Code Explainer & Runner!\nconsole.log("Hello, React!");');
    const [codeLanguage, setCodeLanguage] = useState('javascript');
    const [explanationLanguage, setExplanationLanguage] = useState('English');
    const [explanation, setExplanation] = useState('');
    const [output, setOutput] = useState('');
    const [isLoadingExplain, setIsLoadingExplain] = useState(false);
    const [isLoadingRun, setIsLoadingRun] = useState(false);
    const [history, setHistory] = useState([]);
    const [theme, setTheme] = useState('dark');
    const [stdin, setStdin] = useState('');
    const [isEditorReady, setIsEditorReady] = useState(false);

    // Effect to load data from localStorage on initial render
    useEffect(() => {
        try {
            const savedHistory = localStorage.getItem('codeExplainerHistory');
            if (savedHistory) setHistory(JSON.parse(savedHistory));

            const savedTheme = localStorage.getItem('theme') || 'dark';
            setTheme(savedTheme);
            document.documentElement.className = savedTheme;
        } catch (error) {
            console.error("Failed to access localStorage:", error);
        }
    }, []);

    const handleRunCode = async () => {
        setIsLoadingRun(true);
        setOutput('Executing...');
        try {
            const response = await fetch('/api/run', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code, language: codeLanguage, stdin }),
            });
            const data = await response.json();
            setOutput(data.output || '(No output produced)');
        } catch (err) {
            setOutput(`Execution failed: ${err.message}`);
        }
        setIsLoadingRun(false);
    };

    const handleExplainCode = async () => {
        setIsLoadingExplain(true);
        setExplanation('');
        let fullExplanation = '';
        try {
            const response = await fetch('/api/explain', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code, language: explanationLanguage })
            });
            
            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            while (true) {
                const { done, value } = await reader.read();
                if (done) {
                    const newHistoryEntry = { id: Date.now(), code, codeLanguage, explanationLanguage, explanation: fullExplanation };
                    const updatedHistory = [newHistoryEntry, ...history.slice(0, 19)]; // Keep history to 20 items
                    setHistory(updatedHistory);
                    localStorage.setItem('codeExplainerHistory', JSON.stringify(updatedHistory));
                    break;
                }
                const chunkText = decoder.decode(value);
                fullExplanation += chunkText;
                setExplanation(prev => prev + chunkText);
            }
        } catch (err) {
            setExplanation(`Error: ${err.message}`);
        }
        setIsLoadingExplain(false);
    };
    
    const toggleTheme = () => {
        const newTheme = theme === 'light' ? 'dark' : 'light';
        setTheme(newTheme);
        localStorage.setItem('theme', newTheme);
        document.documentElement.className = newTheme;
    };

    const clearHistory = () => {
        if (confirm("Are you sure you want to clear all history?")) {
            setHistory([]);
            localStorage.removeItem('codeExplainerHistory');
        }
    };
    
    const loadFromHistory = (item) => {
        setCode(item.code);
        setCodeLanguage(item.codeLanguage);
        setExplanationLanguage(item.explanationLanguage);
        setExplanation(item.explanation);
    };

    return (
        <>
            <Script 
                src="https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.33.0/min/vs/loader.min.js"
                onReady={() => setIsEditorReady(true)}
            />
            <div className={`grid grid-cols-1 md:grid-cols-4 min-h-screen bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-200 font-sans`}>
                <aside className="col-span-1 bg-gray-200 dark:bg-gray-800 p-4 border-r border-gray-300 dark:border-gray-700 flex flex-col">
                    <div className="flex justify-between items-center mb-4">
                        <h2 className="text-xl font-bold">History</h2>
                        <button onClick={clearHistory} className="text-xs text-red-600 dark:text-red-400 hover:underline">Clear All</button>
                    </div>
                    <ul className="overflow-y-auto flex-grow">
                        {history.length > 0 ? history.map(item => (
                            <li key={item.id} onClick={() => loadFromHistory(item)} className="p-2 rounded-md mb-2 bg-gray-300 dark:bg-gray-700 cursor-pointer hover:bg-gray-400 dark:hover:bg-gray-600">
                                <span className="font-bold text-sm">{item.codeLanguage}</span>
                                <p className="text-xs text-gray-600 dark:text-gray-400 truncate">{item.code}</p>
                            </li>
                        )) : <li className="text-xs text-gray-500 text-center p-4">Your history will appear here.</li>}
                    </ul>
                    <button onClick={toggleTheme} className="w-full mt-4 p-2 rounded-md bg-gray-300 dark:bg-gray-700 text-sm">
                        Switch to {theme === 'light' ? 'Dark' : 'Light'} Mode
                    </button>
                </aside>
                
                <main className="col-span-3 p-4 md:p-8">
                    <header className="text-center mb-8">
                        <h1 className="text-3xl md:text-4xl font-bold">AI Code Explainer & Runner</h1>
                        <p className="text-gray-600 dark:text-gray-400">Built with Next.js & React</p>
                    </header>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                        <div>
                            <label htmlFor="language-selector" className="block text-sm font-medium text-gray-600 dark:text-gray-400 mb-2">Code Language:</label>
                            <select id="language-selector" value={codeLanguage} onChange={e => setCodeLanguage(e.target.value)} className="bg-gray-200 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-sm rounded-lg block w-full p-2.5">
                                <option value="javascript">JavaScript</option><option value="python">Python</option><option value="java">Java</option><option value="c">C</option><option value="cpp">C++</option><option value="csharp">C#</option>
                            </select>
                        </div>
                        <div>
                            <label htmlFor="output-language-selector" className="block text-sm font-medium text-gray-600 dark:text-gray-400 mb-2">Explanation Language:</label>
                            <select id="output-language-selector" value={explanationLanguage} onChange={e => setExplanationLanguage(e.target.value)} className="bg-gray-200 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-sm rounded-lg block w-full p-2.5">
                                <option value="English">English</option><option value="Hindi">Hindi</option><option value="Marathi">Marathi</option>
                            </select>
                        </div>
                    </div>

                    {isEditorReady ? 
                        <MonacoEditor code={code} setCode={setCode} language={codeLanguage} theme={theme} /> : 
                        <div className="shadow-lg h-96 border border-gray-300 dark:border-gray-700 rounded-lg flex items-center justify-center bg-gray-100 dark:bg-gray-800"><p>Loading Editor...</p></div>
                    }

                    <div className="flex justify-center items-center gap-4 mt-6">
                        <button onClick={handleRunCode} disabled={isLoadingRun || !isEditorReady} className="bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-8 rounded-lg text-lg disabled:opacity-50 disabled:cursor-not-allowed">
                            {isLoadingRun ? 'Running...' : '► Run Code'}
                        </button>
                        <button onClick={handleExplainCode} disabled={isLoadingExplain || !isEditorReady} className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-8 rounded-lg text-lg disabled:opacity-50 disabled:cursor-not-allowed">
                            {isLoadingExplain ? 'Generating...' : 'Explain Code'}
                        </button>
                    </div>
                    
                     <div className={`mt-8 ${(!output && !isLoadingRun) ? 'hidden' : ''}`}>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="rounded-lg shadow-inner">
                                <div className="flex justify-between items-center bg-gray-200 dark:bg-gray-800 rounded-t-lg px-4 py-2 border-b border-gray-300 dark:border-gray-600">
                                    <h2 className="text-lg font-semibold">Input (stdin)</h2>
                                </div>
                                <textarea value={stdin} onChange={e => setStdin(e.target.value)} className="w-full h-28 p-4 text-sm rounded-b-lg border-none focus:ring-0 bg-gray-100 dark:bg-gray-700" placeholder="Enter input for your program here..."></textarea>
                            </div>
                            <div className="rounded-lg shadow-inner bg-black">
                                <div className="flex justify-between items-center bg-gray-200 dark:bg-gray-800 rounded-t-lg px-4 py-2 border-b border-gray-300 dark:border-gray-600">
                                    <h2 className="text-lg font-semibold">Output</h2>
                                    <button onClick={() => setOutput('')} className="text-xs text-gray-500 hover:text-gray-800 dark:hover:text-white">Clear</button>
                                </div>
                                <pre className="text-gray-200 dark:text-gray-300 p-4 text-sm overflow-x-auto min-h-[100px]">{output}</pre>
                            </div>
                        </div>
                    </div>

                    {explanation && (
                        <div className="mt-8 p-6 bg-gray-200 dark:bg-gray-800 rounded-lg shadow-inner">
                            <div className="flex justify-between items-center border-b border-gray-300 dark:border-gray-600 pb-2 mb-4">
                                <h2 className="text-2xl font-semibold">Explanation</h2>
                                <button onClick={() => navigator.clipboard.writeText(explanation)} className="bg-gray-300 dark:bg-gray-600 hover:bg-gray-400 dark:hover:bg-gray-500 font-bold py-1 px-3 rounded-md text-sm">Copy</button>
                            </div>
                            <div className="whitespace-pre-wrap font-sans">{explanation}</div>
                        </div>
                    )}
                </main>
            </div>
        </>
    );
}