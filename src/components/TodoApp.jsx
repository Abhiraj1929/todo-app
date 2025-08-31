import { useState, useEffect } from 'react';
import axios from 'axios';

export default function TodoApp() {
  const [todos, setTodos] = useState([]);
  const [newTodo, setNewTodo] = useState({ title: '', description: '' });
  const [editingTodo, setEditingTodo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState('');
  const [isOnline, setIsOnline] = useState(true);
  const [filter, setFilter] = useState('all');
  const [showStats, setShowStats] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Get token with error handling
  const getToken = () => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('token');
    }
    return null;
  };

  const token = getToken();

  // Network status detection
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Fetch todos on component mount
  useEffect(() => {
    if (token) {
      fetchTodos();
    }
  }, [token]);

  // Real-time updates every 30 seconds
  useEffect(() => {
    if (!token || !isOnline) return;
    
    const interval = setInterval(() => {
      fetchTodos();
    }, 30000);

    return () => clearInterval(interval);
  }, [token, isOnline]);

  const fetchTodos = async () => {
    if (!token) {
      setError('No authentication token found');
      setFetching(false);
      return;
    }

    try {
      setError('');
      const response = await axios.get('/api/todos', {
        headers: { 
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      setTodos(response.data);
    } catch (error) {
      console.error('Error fetching todos:', error);
      setError('Failed to fetch todos. Please try again.');
      
      if (error.response?.status === 401) {
        localStorage.removeItem('token');
        window.location.href = '/login';
      }
    } finally {
      setFetching(false);
    }
  };

  const createTodo = async (e) => {
    e.preventDefault();
    if (!newTodo.title.trim()) return;
    
    setLoading(true);
    setError('');

    try {
      const response = await axios.post('/api/todos', newTodo, {
        headers: { 
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      setNewTodo({ title: '', description: '' });
      await fetchTodos();
      
      // Success animation
      const form = e.target;
      form.classList.add('animate-pulse');
      setTimeout(() => form.classList.remove('animate-pulse'), 500);
      
    } catch (error) {
      console.error('Error creating todo:', error);
      setError('Failed to create todo. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const updateTodo = async (id, updates) => {
    // Optimistic update
    setTodos(prevTodos => 
      prevTodos.map(todo => 
        todo._id === id ? { ...todo, ...updates, updatedAt: new Date() } : todo
      )
    );

    try {
      setError('');
      await axios.put(`/api/todos/${id}`, updates, {
        headers: { 
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
    } catch (error) {
      console.error('Error updating todo:', error);
      setError('Failed to update todo. Please try again.');
      // Revert optimistic update on error
      fetchTodos();
    }
  };

  const deleteTodo = async (id) => {
    if (!window.confirm('Are you sure you want to delete this todo?')) return;
    
    // Optimistic delete
    setTodos(prevTodos => prevTodos.filter(todo => todo._id !== id));
    
    try {
      setError('');
      await axios.delete(`/api/todos/${id}`, {
        headers: { 
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
    } catch (error) {
      console.error('Error deleting todo:', error);
      setError('Failed to delete todo. Please try again.');
      // Revert optimistic delete on error
      fetchTodos();
    }
  };

  // Filter and search todos
  const filteredTodos = todos.filter(todo => {
    const matchesSearch = todo.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         (todo.description && todo.description.toLowerCase().includes(searchQuery.toLowerCase()));
    
    if (filter === 'completed') return todo.completed && matchesSearch;
    if (filter === 'pending') return !todo.completed && matchesSearch;
    return matchesSearch;
  });

  const clearError = () => setError('');

  const todosStats = {
    total: todos.length,
    completed: todos.filter(t => t.completed).length,
    pending: todos.filter(t => !t.completed).length,
    completionRate: todos.length > 0 ? Math.round((todos.filter(t => t.completed).length / todos.length) * 100) : 0
  };

  if (fetching) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-gray-800 flex items-center justify-center px-4">
        <div className="text-center">
          <div className="relative mb-8">
            <div className="w-24 h-24 border-4 border-gray-700 border-t-white rounded-full animate-spin mx-auto"></div>
            <div className="absolute inset-0 w-20 h-20 border-4 border-transparent border-r-gray-400 rounded-full animate-spin mx-auto mt-2 ml-2" style={{ animationDirection: 'reverse', animationDuration: '1.5s' }}></div>
          </div>
          <div className="bg-gray-800/90 backdrop-blur-sm rounded-2xl p-8 shadow-2xl border border-gray-700">
            <h3 className="text-xl font-bold text-white mb-3">Loading your todos...</h3>
            <p className="text-gray-400">Please wait while we fetch your tasks</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-gray-800">
      {/* Fixed Header */}
      {/* Simple Internal Header */}
<div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
  <div className="flex items-center justify-between mb-6">
    <div className="flex items-center space-x-3">
      <h2 className="text-xl font-bold text-white">Your Tasks</h2>
      <span className="text-gray-400 text-sm">
        ({todos.length} {todos.length === 1 ? 'task' : 'tasks'})
      </span>
    </div>
    
    <div className="flex items-center space-x-3">
      {/* Quick actions */}
      <button
        onClick={() => setShowStats(!showStats)}
        className="p-2 text-gray-400 hover:text-white transition-colors rounded-lg hover:bg-gray-800"
        title="Toggle Statistics"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      </button>
      
      <div className="flex items-center space-x-2">
        <div className={`w-2 h-2 rounded-full ${isOnline ? 'bg-green-400' : 'bg-red-400'} animate-pulse`}></div>
        <span className="text-xs text-gray-400 hidden sm:inline">
          {isOnline ? 'Synced' : 'Offline'}
        </span>
      </div>
    </div>
  </div>
</div>


      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Enhanced Stats Bar */}
        {showStats && todos.length > 0 && (
          <div className="bg-gray-800/90 backdrop-blur-sm rounded-2xl p-6 shadow-2xl border border-gray-700">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-white flex items-center">
                <span className="mr-2">📊</span> Task Analytics
              </h3>
              <div className="text-sm text-gray-400">
                {new Date().toLocaleDateString()}
              </div>
            </div>
            
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
              <div className="bg-gray-900 rounded-xl p-4 border border-gray-700 hover:border-gray-600 transition-all duration-300 transform hover:scale-105">
                <div className="text-center">
                  <div className="text-2xl font-bold text-white">{todosStats.total}</div>
                  <div className="text-xs text-gray-400 font-medium">Total</div>
                </div>
              </div>
              
              <div className="bg-gray-900 rounded-xl p-4 border border-gray-700 hover:border-gray-600 transition-all duration-300 transform hover:scale-105">
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-400">{todosStats.completed}</div>
                  <div className="text-xs text-gray-400 font-medium">Completed</div>
                </div>
              </div>
              
              <div className="bg-gray-900 rounded-xl p-4 border border-gray-700 hover:border-gray-600 transition-all duration-300 transform hover:scale-105">
                <div className="text-center">
                  <div className="text-2xl font-bold text-orange-400">{todosStats.pending}</div>
                  <div className="text-xs text-gray-400 font-medium">Pending</div>
                </div>
              </div>
              
              <div className="bg-gray-900 rounded-xl p-4 border border-gray-700 hover:border-gray-600 transition-all duration-300 transform hover:scale-105">
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-400">{todosStats.completionRate}%</div>
                  <div className="text-xs text-gray-400 font-medium">Complete</div>
                </div>
              </div>
            </div>
            
            {/* Progress Bar */}
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-gray-300">Overall Progress</span>
                <span className="text-sm text-gray-400">{todosStats.completionRate}%</span>
              </div>
              <div className="w-full bg-gray-700 rounded-full h-3 overflow-hidden">
                <div 
                  className="bg-gradient-to-r from-gray-400 to-white h-3 rounded-full transition-all duration-1000 ease-out"
                  style={{ width: `${todosStats.completionRate}%` }}
                ></div>
              </div>
            </div>
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div className="bg-red-900/50 border border-red-700 p-4 rounded-2xl shadow-lg">
            <div className="flex items-start">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-red-400 mt-0.5" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3 flex-1">
                <p className="text-sm text-red-300 font-medium">{error}</p>
              </div>
              <button
                onClick={clearError}
                className="ml-4 text-red-400 hover:text-red-300 transition-colors"
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        )}

        {/* Search and Filter Bar */}
        <div className="bg-gray-800/90 backdrop-blur-sm rounded-2xl p-4 shadow-2xl border border-gray-700">
          <div className="flex flex-col sm:flex-row gap-4">
            {/* Search */}
            <div className="flex-1 relative">
              <svg className="absolute left-3 top-3 h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                placeholder="Search todos..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-3 bg-gray-900 border border-gray-700 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-white/20 focus:border-gray-600 transition-all duration-300"
              />
            </div>
            
            {/* Filter Buttons */}
            <div className="flex rounded-xl overflow-hidden border border-gray-700">
              {['all', 'pending', 'completed'].map((filterType) => (
                <button
                  key={filterType}
                  onClick={() => setFilter(filterType)}
                  className={`px-4 py-3 text-sm font-medium capitalize transition-all duration-300 ${
                    filter === filterType
                      ? 'bg-white text-black'
                      : 'bg-gray-900 text-gray-400 hover:text-white hover:bg-gray-800'
                  }`}
                >
                  {filterType}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Create Todo Form */}
        <form 
          onSubmit={createTodo} 
          className="bg-gray-800/90 backdrop-blur-sm p-6 rounded-2xl shadow-2xl border border-gray-700 hover:border-gray-600 transition-all duration-300"
        >
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            <div className="lg:col-span-2">
              <label className="block text-gray-300 text-sm font-semibold mb-2">
                Task Title *
              </label>
              <input
                type="text"
                placeholder="What needs to be done?"
                value={newTodo.title}
                onChange={(e) => setNewTodo({...newTodo, title: e.target.value})}
                className="w-full p-4 bg-gray-900 border border-gray-700 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-white/20 focus:border-gray-600 transition-all duration-300 hover:border-gray-600"
                required
              />
            </div>
            
            <div className="lg:col-span-1">
              <label className="block text-gray-300 text-sm font-semibold mb-2">
                Description
              </label>
              <textarea
                placeholder="Add details..."
                value={newTodo.description}
                onChange={(e) => setNewTodo({...newTodo, description: e.target.value})}
                className="w-full p-4 bg-gray-900 border border-gray-700 rounded-xl h-12 resize-none text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-white/20 focus:border-gray-600 transition-all duration-300 hover:border-gray-600"
              />
            </div>
            
            <div className="lg:col-span-1 flex items-end">
              <button
                type="submit"
                disabled={loading || !isOnline}
                className="w-full bg-white text-black py-4 px-6 rounded-xl font-bold shadow-xl hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-105 active:scale-95 transition-all duration-200"
              >
                {loading ? (
                  <span className="flex items-center justify-center">
                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-black" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Adding...
                  </span>
                ) : (
                  '+ Add Task'
                )}
              </button>
            </div>
          </div>
        </form>

        {/* Todos List */}
        <div className="grid gap-4 sm:gap-6 grid-cols-1 lg:grid-cols-2 xl:grid-cols-3">
          {filteredTodos.map((todo, index) => (
            <div 
              key={todo._id} 
              className={`group bg-gray-800/90 backdrop-blur-sm p-6 rounded-2xl shadow-2xl border border-gray-700 hover:border-gray-600 transition-all duration-300 ${
                todo.completed ? 'opacity-60 hover:opacity-80' : 'hover:scale-105'
              }`}
            >
              <div className="space-y-4">
                {/* Todo Header */}
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <h3 className={`text-xl font-bold transition-all duration-300 ${
                      todo.completed 
                        ? 'line-through text-gray-500' 
                        : 'text-white group-hover:text-gray-300'
                    }`}>
                      {todo.title}
                    </h3>
                    
                    {todo.description && (
                      <p className={`text-sm leading-relaxed mt-2 transition-all duration-300 ${
                        todo.completed ? 'text-gray-600' : 'text-gray-400'
                      }`}>
                        {todo.description}
                      </p>
                    )}
                  </div>
                  
                  {/* Status Badge */}
                  <div className={`ml-3 px-3 py-1 rounded-full text-xs font-bold border transition-all duration-300 ${
                    todo.completed 
                      ? 'bg-gray-700 text-gray-300 border-gray-600' 
                      : 'bg-gray-900 text-white border-gray-600'
                  }`}>
                    {todo.completed ? '✓ Done' : '○ Pending'}
                  </div>
                </div>
                
                {/* Action Buttons */}
                <div className="flex gap-2">
                  <button
                    onClick={() => updateTodo(todo._id, {...todo, completed: !todo.completed})}
                    disabled={!isOnline}
                    className={`flex-1 px-4 py-2 rounded-xl text-sm font-bold border transition-all duration-300 transform hover:scale-105 active:scale-95 disabled:opacity-50 ${
                      todo.completed 
                        ? 'bg-gray-700 text-white border-gray-600 hover:bg-gray-600' 
                        : 'bg-white text-black border-gray-300 hover:bg-gray-200'
                    }`}
                  >
                    {todo.completed ? '↺ Undo' : '✓ Complete'}
                  </button>
                  
                  <button
                    onClick={() => deleteTodo(todo._id)}
                    disabled={!isOnline}
                    className="px-4 py-2 bg-gray-900 text-gray-400 border border-gray-700 rounded-xl text-sm font-bold hover:text-white hover:bg-red-900 hover:border-red-800 transform hover:scale-105 active:scale-95 transition-all duration-300 disabled:opacity-50"
                  >
                    ✕
                  </button>
                </div>
                
                {/* Todo Meta */}
                <div className="pt-3 border-t border-gray-700 text-xs text-gray-500 space-y-1">
                  <div className="flex justify-between items-center">
                    <span>📅 {new Date(todo.createdAt).toLocaleDateString()}</span>
                    {todo.updatedAt !== todo.createdAt && (
                      <span>🔄 Updated</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Enhanced Empty State */}
        {filteredTodos.length === 0 && !fetching && (
          <div className="text-center py-16">
            <div className="bg-gray-800/90 backdrop-blur-sm rounded-2xl p-12 shadow-2xl border border-gray-700 max-w-md mx-auto">
              <div className="text-6xl mb-6">📝</div>
              <h3 className="text-2xl font-bold text-white mb-4">
                {searchQuery ? 'No matching todos' : 'No todos yet!'}
              </h3>
              <p className="text-gray-400 leading-relaxed">
                {searchQuery 
                  ? `No todos found matching "${searchQuery}"`
                  : 'Create your first task above to get started with your productivity journey.'
                }
              </p>
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="mt-4 px-6 py-2 bg-white text-black rounded-xl font-bold hover:bg-gray-200 transition-all duration-300 transform hover:scale-105"
                >
                  Clear Search
                </button>
              )}
            </div>
          </div>
        )}

        {/* Offline Notice */}
        {!isOnline && (
          <div className="fixed bottom-4 right-4 bg-gray-900 border border-gray-700 text-white px-4 py-2 rounded-xl shadow-2xl">
            <div className="flex items-center space-x-2 text-sm">
              <div className="w-2 h-2 bg-red-400 rounded-full animate-pulse"></div>
              <span>You're offline</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
