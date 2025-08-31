"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import TodoApp from "../components/TodoApp";

export default function Home() {
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [username, setUsername] = useState("");
  const [isOnline, setIsOnline] = useState(true);
  const router = useRouter();

  // Network status detection
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    // Add small delay to prevent flash of loading
    const timer = setTimeout(() => {
      const token = localStorage.getItem("token");
      const storedUsername = localStorage.getItem("username");

      if (!token) {
        router.push("/login");
      } else {
        setAuthenticated(true);
        setUsername(storedUsername || "User");
      }
      setLoading(false);
    }, 300);

    return () => clearTimeout(timer);
  }, [router]);

  const handleLogout = () => {
    // Add confirmation dialog
    if (window.confirm("Are you sure you want to logout?")) {
      localStorage.removeItem("token");
      localStorage.removeItem("username");
      router.push("/login");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-gray-800 flex justify-center items-center">
        <div className="text-center">
          {/* Professional loading animation */}
          <div className="relative mb-8">
            <div className="w-20 h-20 border-4 border-gray-700 border-t-white rounded-full animate-spin mx-auto"></div>
            <div
              className="absolute inset-0 w-16 h-16 border-4 border-transparent border-r-gray-400 rounded-full animate-spin mx-auto mt-2 ml-2"
              style={{
                animationDirection: "reverse",
                animationDuration: "1.5s",
              }}
            ></div>
            <div
              className="absolute inset-0 w-12 h-12 border-4 border-transparent border-b-gray-300 rounded-full animate-spin mx-auto mt-4 ml-4"
              style={{ animationDuration: "2s" }}
            ></div>
          </div>

          <div className="bg-gray-800/90 backdrop-blur-sm rounded-2xl p-8 shadow-2xl border border-gray-700">
            <h3 className="text-2xl font-bold text-white mb-3">TodoMaster</h3>
            <p className="text-gray-400 mb-4">
              Initializing your workspace&hellip;
            </p>

            {/* Progress bar */}
            <div className="w-48 bg-gray-700 rounded-full h-2 mx-auto">
              <div
                className="bg-white h-2 rounded-full animate-pulse"
                style={{ width: "70%" }}
              ></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-gray-800 flex justify-center items-center">
        <div className="bg-gray-800/90 backdrop-blur-sm rounded-2xl p-8 shadow-2xl border border-gray-700">
          <div className="text-center">
            <div className="text-4xl mb-4">🔐</div>
            <h3 className="text-xl font-bold text-white mb-2">
              Redirecting&hellip;
            </h3>
            <p className="text-gray-400">
              Please wait while we redirect you to login
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-gray-800">
      {/* Professional Navigation Bar */}
      <nav className="sticky top-0 z-50 bg-black/95 backdrop-blur-md border-b border-gray-800 shadow-2xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16 sm:h-20">
            {/* Logo and Brand */}
            <div className="flex items-center space-x-4">
              <div className="text-2xl sm:text-3xl animate-bounce">📋</div>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-white">
                  Todo<span className="text-gray-400">Master</span>
                </h1>
                <p className="text-xs text-gray-400 hidden sm:block">
                  Minimal task management
                </p>
              </div>
            </div>

            {/* User Info and Controls */}
            <div className="flex items-center space-x-3 sm:space-x-6">
              {/* Network Status */}
              <div className="hidden sm:flex items-center space-x-2">
                <div
                  className={`w-2 h-2 rounded-full ${
                    isOnline ? "bg-green-400" : "bg-red-400"
                  } animate-pulse`}
                ></div>
                <span className="text-xs text-gray-400">
                  {isOnline ? "Online" : "Offline"}
                </span>
              </div>

              {/* User Welcome */}
              <div className="hidden sm:flex items-center space-x-2 bg-gray-800/50 rounded-xl px-3 py-2 border border-gray-700">
                <div className="w-8 h-8 bg-gradient-to-br from-gray-600 to-gray-800 rounded-full flex items-center justify-center">
                  <span className="text-white text-sm font-bold">
                    {username.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div>
                  <p className="text-white text-sm font-medium">Welcome back</p>
                  <p className="text-gray-400 text-xs">{username}</p>
                </div>
              </div>

              {/* Mobile User Icon */}
              <div className="sm:hidden w-8 h-8 bg-gradient-to-br from-gray-600 to-gray-800 rounded-full flex items-center justify-center">
                <span className="text-white text-sm font-bold">
                  {username.charAt(0).toUpperCase()}
                </span>
              </div>

              {/* Logout Button */}
              <button
                onClick={handleLogout}
                className="group relative px-3 sm:px-6 py-2 sm:py-3 bg-gray-800 hover:bg-red-900 text-gray-300 hover:text-white border border-gray-700 hover:border-red-800 rounded-xl font-bold text-sm sm:text-base transition-all duration-300 transform hover:scale-105 active:scale-95 shadow-lg hover:shadow-xl"
              >
                <span className="hidden sm:inline">Logout</span>
                <span className="sm:hidden">
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                    />
                  </svg>
                </span>

                {/* Hover effect overlay */}
                <div className="absolute inset-0 bg-gradient-to-r from-red-600/20 to-pink-600/20 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
              </button>
            </div>
          </div>
        </div>

        {/* Mobile User Info Bar */}
        <div className="sm:hidden bg-gray-800/30 border-t border-gray-800 px-4 py-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className="text-gray-400 text-sm">Welcome,</span>
              <span className="text-white text-sm font-medium">{username}</span>
            </div>
            <div className="flex items-center space-x-2">
              <div
                className={`w-1.5 h-1.5 rounded-full ${
                  isOnline ? "bg-green-400" : "bg-red-400"
                } animate-pulse`}
              ></div>
              <span className="text-xs text-gray-400">
                {isOnline ? "Online" : "Offline"}
              </span>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="relative">
        <TodoApp />
      </main>

      {/* Footer */}
      <footer className="bg-black/50 backdrop-blur-sm border-t border-gray-800 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col sm:flex-row justify-between items-center space-y-4 sm:space-y-0">
            <div className="flex items-center space-x-2">
              <span className="text-gray-400 text-sm">© 2025 TodoMaster</span>
              <span className="text-gray-600">•</span>
              <span className="text-gray-400 text-sm">
                Built with Next.js & MongoDB
              </span>
            </div>

            <div className="flex items-center space-x-4">
              <div className="text-xs text-gray-500">
                Data auto-expires after 30 days
              </div>
              <div
                className={`flex items-center space-x-1 text-xs ${
                  isOnline ? "text-green-400" : "text-red-400"
                }`}
              >
                <div
                  className={`w-1.5 h-1.5 rounded-full ${
                    isOnline ? "bg-green-400" : "bg-red-400"
                  }`}
                ></div>
                <span>Real-time sync</span>
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* Offline Banner */}
      {!isOnline && (
        <div className="fixed top-20 sm:top-24 left-1/2 transform -translate-x-1/2 z-40">
          <div className="bg-red-900/90 backdrop-blur-sm border border-red-700 text-white px-6 py-3 rounded-xl shadow-2xl animate-slide-down">
            <div className="flex items-center space-x-3">
              <svg
                className="w-5 h-5 text-red-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z"
                />
              </svg>
              <div>
                <p className="text-sm font-medium">You&apos;re offline</p>
                <p className="text-xs text-red-200">
                  Changes will sync when you reconnect
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        @keyframes slide-down {
          from {
            opacity: 0;
            transform: translate(-50%, -20px);
          }
          to {
            opacity: 1;
            transform: translate(-50%, 0);
          }
        }

        .animate-slide-down {
          animation: slide-down 0.4s ease-out forwards;
        }
      `}</style>
    </div>
  );
}
