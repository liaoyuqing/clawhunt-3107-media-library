import MediaLibraryPage from './pages/MediaLibraryPage';

export default function App() {
  return (
    <div className="app-shell">
      <div className="app-bar">
        <span className="app-brand">会员空间平台 · 官网管理</span>
        <span className="app-env">数据源：内存桩 mockApi（无真实网络请求）</span>
      </div>
      <main className="app-main">
        <MediaLibraryPage />
      </main>
    </div>
  );
}
