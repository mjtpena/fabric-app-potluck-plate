import type { ReactNode } from 'react';
import { mountApp } from '@x10/shared/runtime';
import { ClipboardList, Flame, Info, ListOrdered, Users, Utensils } from 'lucide-react';

import { App } from './App';
import { config } from './app.config';
import './index.css';

const icons: Record<string, ReactNode> = {
  '/': <Utensils size={16} />,
  '/signup': <ClipboardList size={16} />,
  '/roster': <Users size={16} />,
  '/warmer': <Flame size={16} />,
  '/table': <ListOrdered size={16} />,
  '/about': <Info size={16} />,
};

const nav = config.nav.map((item) => ({
  ...item,
  icon: icons[item.to],
}));

mountApp({ ...config, nav }, <App />);
