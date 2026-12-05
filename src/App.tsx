import { BrowserRouter } from 'react-router-dom';
import { ComposerProvider } from '@/context/ComposerContext';
import { PortfolioProvider } from '@/context/PortfolioContext';
import { SeoProvider } from '@/context/SeoContext';
import { PortfolioApp } from '@/PortfolioApp';

export default function App() {
  return (
    <BrowserRouter>
      <PortfolioProvider>
        <SeoProvider>
          <ComposerProvider>
            <PortfolioApp />
          </ComposerProvider>
        </SeoProvider>
      </PortfolioProvider>
    </BrowserRouter>
  );
}
