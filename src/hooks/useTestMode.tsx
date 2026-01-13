import { createContext, useContext, useState, ReactNode } from 'react';

interface TestModeContextType {
  testMode: boolean;
  toggleTestMode: () => void;
}

const TestModeContext = createContext<TestModeContextType | undefined>(undefined);

export function TestModeProvider({ children }: { children: ReactNode }) {
  const [testMode, setTestMode] = useState(false);

  const toggleTestMode = () => {
    setTestMode(prev => !prev);
  };

  return (
    <TestModeContext.Provider value={{ testMode, toggleTestMode }}>
      {children}
    </TestModeContext.Provider>
  );
}

export function useTestMode() {
  const context = useContext(TestModeContext);
  if (context === undefined) {
    throw new Error('useTestMode must be used within a TestModeProvider');
  }
  return context;
}
