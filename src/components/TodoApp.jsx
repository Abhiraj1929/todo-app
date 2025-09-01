import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';

export default function TodoApp() {
  const [todos, setTodos] = useState([]);
  const [newTodo, setNewTodo] = useState({ title: '', description: '' });
  const [editingTodo, setEditingTodo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState('');
  const [isOnline, setIsOnline] = useState(true);
  const [filter, setFilter] = useState('today');
  const [showStats, setShowStats] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [monthlyView, setMonthlyView] = useState(false);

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

  // Fetch todos function with useCallback to prevent infinite loops
  const fetchTodos = useCallback(async () => {
    if (!token) {
      setError('No authentication token found');
      setFetching(false);
      return;
    }

    try {
      setError('');
      console.log('🔄 Fetching todos...');
      const response = await axios.get('/api/todos', {
        headers: { 
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      console.log('✅ Todos fetched successfully:', response.data.length);
      setTodos(response.data);
    } catch (error) {
      console.error('❌ Error fetching todos:', error);
      console.error('Error response:', error.response?.data);
      setError(error.response?.data?.message || 'Failed to fetch todos. Please try again.');
      
      if (error.response?.status === 401) {
        console.log('🔐 Unauthorized - redirecting to login');
        localStorage.removeItem('token');
        window.location.href = '/login';
      }
    } finally {
      setFetching(false);
    }
  }, [token]);

  // FIXED: Update todo function with proper data validation
  const updateTodo = useCallback(async (id, updates) => {
    console.log('🔄 Updating todo:', { id, updates });
    
    // Validate ID format
    if (!id || !/^[0-9a-fA-F]{24}$/.test(id)) {
      console.error('❌ Invalid todo ID format:', id);
      setError('Invalid todo ID');
      return;
    }

    // Validate and clean updates object
    if (!updates || typeof updates !== 'object') {
      console.error('❌ Invalid updates object:', updates);
      setError('Invalid update data');
      return;
    }

    // Only allow specific fields to prevent sending invalid data
    const validUpdates = {};
    const allowedFields = ['title', 'description', 'completed', 'expired', 'dueDate', 'createdDate'];
    
    for (const field of allowedFields) {
      if (updates.hasOwnProperty(field)) {
        validUpdates[field] = updates[field];
      }
    }

    console.log('🔧 Cleaned updates:', validUpdates);

    // Optimistic update
    setTodos(prevTodos => 
      prevTodos.map(todo => 
        todo._id === id ? { ...todo, ...validUpdates, updatedAt: new Date() } : todo
      )
    );

    try {
      setError('');
      console.log('📡 Sending update request...');
      
      const response = await axios.put(`/api/todos/${id}`, validUpdates, {
        headers: { 
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      console.log('✅ Todo updated successfully:', response.data);
      
    } catch (error) {
      console.error('❌ Error updating todo:', error);
      console.error('Error response:', error.response?.data);
      console.error('Error status:', error.response?.status);
      
      // Handle specific error cases
      if (error.response?.status === 401) {
        localStorage.removeItem('token');
        window.location.href = '/login';
        return;
      }
      
      if (error.response?.status === 404) {
        setError('Todo not found. It may have been deleted.');
        fetchTodos();
        return;
      }
      
      if (error.response?.status === 400) {
        setError('Invalid request. Please try again.');
        fetchTodos();
        return;
      }
      
      setError(error.response?.data?.message || 'Failed to update todo. Please try again.');
      fetchTodos();
    }
  }, [token, fetchTodos]);

  // FIXED: Check expired tasks function with proper dependency management
  const checkExpiredTasks = useCallback(async () => {
    if (!todos.length) return;
    
    const today = new Date().toISOString().split('T')[0];
    const expiredTodos = todos.filter(todo => 
      !todo.completed && 
      todo.dueDate && 
      todo.dueDate < today &&
      !todo.expired
    );

    console.log('🔍 Found expired todos:', expiredTodos.length);

    for (const todo of expiredTodos) {
      console.log('⏰ Marking todo as expired:', todo._id);
      await updateTodo(todo._id, { expired: true });
    }
  }, [todos, updateTodo]);

  // Fetch todos on component mount
  useEffect(() => {
    if (token) {
      fetchTodos();
    }
  }, [token, fetchTodos]);

  // FIXED: Real-time updates without infinite loop
  useEffect(() => {
    if (!token || !isOnline) return;
    
    const interval = setInterval(() => {
      fetchTodos();
    }, 30000);

    return () => clearInterval(interval);
  }, [token, isOnline, fetchTodos]);

  // FIXED: Separate useEffect for expired tasks
  useEffect(() => {
    if (todos.length > 0) {
      checkExpiredTasks();
    }
  }, [todos.length]); // Only run when todos length changes

  // Check for expired tasks at midnight
  useEffect(() => {
    const checkMidnight = () => {
      const now = new Date();
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(0, 0, 0, 0);
      
      const timeUntilMidnight = tomorrow.getTime() - now.getTime();
      
      setTimeout(() => {
        checkExpiredTasks();
        checkMidnight();
      }, timeUntilMidnight);
    };

    checkMidnight();
  }, [checkExpiredTasks]);

  const createTodo = async (e) => {
    e.preventDefault();
    if (!newTodo.title.trim()) return;
    
    setLoading(true);
    setError('');

    try {
      const todoData = {
        title: newTodo.title.trim(),
        description: newTodo.description.trim(),
        dueDate: selectedDate,
        createdDate: selectedDate,
        completed: false,
        expired: false
      };

      console.log('📝 Creating todo:', todoData);

      const response = await axios.post('/api/todos', todoData, {
        headers: { 
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      console.log('✅ Todo created successfully:', response.data);
      
      setNewTodo({ title: '', description: '' });
      await fetchTodos();
      
      const form = e.target;
      form.classList.add('animate-pulse');
      setTimeout(() => form.classList.remove('animate-pulse'), 500);
      
    } catch (error) {
      console.error('❌ Error creating todo:', error);
      console.error('Error response:', error.response?.data);
      
      if (error.response?.status === 401) {
        localStorage.removeItem('token');
        window.location.href = '/login';
        return;
      }
      
      setError(error.response?.data?.message || 'Failed to create todo. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const deleteTodo = async (id) => {
    if (!window.confirm('Are you sure you want to delete this todo?')) return;
    
    console.log('🗑️ Deleting todo:', id);
    
    if (!id || !/^[0-9a-fA-F]{24}$/.test(id)) {
      console.error('❌ Invalid todo ID format:', id);
      setError('Invalid todo ID');
      return;
    }
    
    setTodos(prevTodos => prevTodos.filter(todo => todo._id !== id));
    
    try {
      setError('');
      console.log('📡 Sending delete request...');
      
      await axios.delete(`/api/todos/${id}`, {
        headers: { 
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      console.log('✅ Todo deleted successfully');
      
    } catch (error) {
      console.error('❌ Error deleting todo:', error);
      console.error('Error response:', error.response?.data);
      
      if (error.response?.status === 401) {
        localStorage.removeItem('token');
        window.location.href = '/login';
        return;
      }
      
      if (error.response?.status === 404) {
        console.log('⚠️ Todo already deleted');
        return;
      }
      
      setError(error.response?.data?.message || 'Failed to delete todo. Please try again.');
      fetchTodos();
    }
  };

  // Helper functions
  const isToday = (date) => {
    const today = new Date().toISOString().split('T')[0];
    return date === today;
  };

  const isThisMonth = (date) => {
    if (!date) return false;
    const today = new Date();
    const todoDate = new Date(date);
    return todoDate.getMonth() === today.getMonth() && 
           todoDate.getFullYear() === today.getFullYear();
  };

  const getDaysInCurrentMonth = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    
    const days = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day);
      const dateStr = date.toISOString().split('T')[0];
      const dayTodos = todos.filter(todo => 
        (todo.dueDate === dateStr) || 
        (todo.createdDate === dateStr && !todo.dueDate)
      );
      const completed = dayTodos.filter(todo => todo.completed).length;
      const total = dayTodos.length;
      
      days.push({
        date: dateStr,
        day: day,
        total,
        completed,
        completionRate: total > 0 ? Math.round((completed / total) * 100) : 0
      });
    }
    return days;
  };

  // Filter todos based on current filter and selected date
  const filteredTodos = todos.filter(todo => {
    const matchesSearch = todo.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         (todo.description && todo.description.toLowerCase().includes(searchQuery.toLowerCase()));
    
    let dateMatch = true;
    if (filter === 'today') {
      dateMatch = isToday(todo.dueDate || todo.createdDate);
    } else if (filter === 'month') {
      dateMatch = isThisMonth(todo.dueDate || todo.createdDate);
    } else if (filter === 'date') {
      dateMatch = (todo.dueDate === selectedDate) || 
                  (todo.createdDate === selectedDate && !todo.dueDate);
    }

    let statusMatch = true;
    if (filter === 'completed') {
      statusMatch = todo.completed;
      dateMatch = true;
    } else if (filter === 'pending') {
      statusMatch = !todo.completed && !todo.expired;
    } else if (filter === 'expired') {
      statusMatch = todo.expired;
      dateMatch = true;
    }

    return matchesSearch && dateMatch && statusMatch;
  });

  const clearError = () => setError('');

  const todaysStats = {
    total: todos.filter(todo => isToday(todo.dueDate || todo.createdDate)).length,
    completed: todos.filter(todo => isToday(todo.dueDate || todo.createdDate) && todo.completed).length,
    pending: todos.filter(todo => isToday(todo.dueDate || todo.createdDate) && !todo.completed && !todo.expired).length,
    expired: todos.filter(todo => isToday(todo.dueDate || todo.createdDate) && todo.expired).length,
    completionRate: 0
  };

  todaysStats.completionRate = todaysStats.total > 0 ? 
    Math.round((todaysStats.completed / todaysStats.total) * 100) : 0;

  const monthlyStats = {
    total: todos.filter(todo => isThisMonth(todo.dueDate || todo.createdDate)).length,
    completed: todos.filter(todo => isThisMonth(todo.dueDate || todo.createdDate) && todo.completed).length,
    pending: todos.filter(todo => isThisMonth(todo.dueDate || todo.createdDate) && !todo.completed && !todo.expired).length,
    expired: todos.filter(todo => isThisMonth(todo.dueDate || todo.createdDate) && todo.expired).length,
    completionRate: 0
  };

  monthlyStats.completionRate = monthlyStats.total > 0 ? 
    Math.round((monthlyStats.completed / monthlyStats.total) * 100) : 0;

  // Auto-redirect if no token
  useEffect(() => {
    if (!token && typeof window !== 'undefined') {
      console.log('❌ No token found, redirecting to login');
      window.location.href = '/login';
      return;
    }
  }, [token]);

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
      {/* Header */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6 gap-4">
          <div className="flex items-center space-x-3">
            <h2 className="text-xl font-bold text-white">
              {monthlyView ? 'Monthly Overview' : 'Daily Tasks'}
            </h2>
            <span className="text-gray-400 text-sm">
              ({filteredTodos.length} {filteredTodos.length === 1 ? 'task' : 'tasks'})
            </span>
          </div>
          
          <div className="flex items-center space-x-3">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-white/20"
            />
            
            <button
              onClick={() => setMonthlyView(!monthlyView)}
              className="p-2 text-gray-400 hover:text-white transition-colors rounded-lg hover:bg-gray-800"
              title={monthlyView ? 'Daily View' : 'Monthly View'}
            >
              {monthlyView ? (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              ) : (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              )}
            </button>
            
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
        {/* Monthly Calendar View */}
        {monthlyView && (
          <div className="bg-gray-800/90 backdrop-blur-sm rounded-2xl p-6 shadow-2xl border border-gray-700">
            <h3 className="text-lg font-bold text-white mb-6 flex items-center">
              <span className="mr-2">📅</span> Monthly Task Overview - {new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </h3>
            
            <div className="grid grid-cols-7 gap-2 mb-4">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                <div key={day} className="text-center text-sm font-bold text-gray-400 py-2">
                  {day}
                </div>
              ))}
            </div>
            
            <div className="grid grid-cols-7 gap-2">
              {getDaysInCurrentMonth().map(dayData => {
                const isSelected = dayData.date === selectedDate;
                const isTodayDate = dayData.date === new Date().toISOString().split('T')[0];
                
                return (
                  <div 
                    key={dayData.date}
                    className={`p-3 rounded-lg border transition-all duration-300 cursor-pointer min-h-[80px] ${
                      isSelected 
                        ? 'bg-white text-black border-white' 
                        : isTodayDate
                        ? 'bg-blue-900/50 border-blue-600 hover:bg-blue-900/70'
                        : 'bg-gray-900 border-gray-700 hover:border-gray-600'
                    }`}
                    onClick={() => {
                      setSelectedDate(dayData.date);
                      setFilter('date');
                      setMonthlyView(false);
                    }}
                  >
                    <div className="text-sm font-bold mb-2">
                      {dayData.day}
                      {isTodayDate && <span className="text-xs ml-1">Today</span>}
                    </div>
                    {dayData.total > 0 && (
                      <div className="text-xs">
                        <div className={`mb-1 ${dayData.completionRate === 100 ? 'text-green-400' : 'text-yellow-400'}`}>
                          {dayData.completed}/{dayData.total}
                        </div>
                        <div className="w-full bg-gray-700 rounded-full h-1">
                          <div 
                            className="bg-green-400 h-1 rounded-full transition-all duration-300"
                            style={{ width: `${dayData.completionRate}%` }}
                          ></div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Stats */}
        {showStats && !monthlyView && (
          <div className="bg-gray-800/90 backdrop-blur-sm rounded-2xl p-6 shadow-2xl border border-gray-700">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6 gap-4">
              <h3 className="text-lg font-bold text-white flex items-center">
                <span className="mr-2">📊</span> 
                {filter === 'today' ? 'Today\'s Analytics' : 
                 filter === 'month' ? 'Monthly Analytics' : 
                 filter === 'date' ? 'Selected Date Analytics' :
                 'Analytics'}
              </h3>
              <div className="text-sm text-gray-400">
                {filter === 'today' ? 'Today' : 
                 filter === 'month' ? 'This Month' : 
                 filter === 'date' ? new Date(selectedDate).toLocaleDateString() :
                 'All Tasks'}
              </div>
            </div>
            
            <div className="flex flex-wrap gap-2 mb-6">
              <button
                onClick={() => setFilter('today')}
                className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                  filter === 'today' ? 'bg-white text-black' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                }`}
              >
                Today
              </button>
              <button
                onClick={() => setFilter('month')}
                className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                  filter === 'month' ? 'bg-white text-black' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                }`}
              >
                This Month
              </button>
            </div>

            {(() => {
              const stats = filter === 'month' ? monthlyStats : todaysStats;
              return (
                <div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 mb-6">
                    <div className="bg-gray-900 rounded-xl p-4 border border-gray-700 hover:border-gray-600 transition-all duration-300 transform hover:scale-105">
                      <div className="text-center">
                        <div className="text-2xl font-bold text-white">{stats.total}</div>
                        <div className="text-xs text-gray-400 font-medium">Total</div>
                      </div>
                    </div>
                    
                    <div className="bg-gray-900 rounded-xl p-4 border border-gray-700 hover:border-gray-600 transition-all duration-300 transform hover:scale-105">
                      <div className="text-center">
                        <div className="text-2xl font-bold text-green-400">{stats.completed}</div>
                        <div className="text-xs text-gray-400 font-medium">Completed</div>
                      </div>
                    </div>
                    
                    <div className="bg-gray-900 rounded-xl p-4 border border-gray-700 hover:border-gray-600 transition-all duration-300 transform hover:scale-105">
                      <div className="text-center">
                        <div className="text-2xl font-bold text-orange-400">{stats.pending}</div>
                        <div className="text-xs text-gray-400 font-medium">Pending</div>
                      </div>
                    </div>
                    
                    <div className="bg-gray-900 rounded-xl p-4 border border-gray-700 hover:border-gray-600 transition-all duration-300 transform hover:scale-105">
                      <div className="text-center">
                        <div className="text-2xl font-bold text-red-400">{stats.expired}</div>
                        <div className="text-xs text-gray-400 font-medium">Expired</div>
                      </div>
                    </div>
                    
                    <div className="bg-gray-900 rounded-xl p-4 border border-gray-700 hover:border-gray-600 transition-all duration-300 transform hover:scale-105">
                      <div className="text-center">
                        <div className="text-2xl font-bold text-blue-400">{stats.completionRate}%</div>
                        <div className="text-xs text-gray-400 font-medium">Complete</div>
                      </div>
                    </div>
                  </div>
                  
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-medium text-gray-300">Overall Progress</span>
                      <span className="text-sm text-gray-400">{stats.completionRate}%</span>
                    </div>
                    <div className="w-full bg-gray-700 rounded-full h-3 overflow-hidden">
                      <div 
                        className="bg-gradient-to-r from-gray-400 to-white h-3 rounded-full transition-all duration-1000 ease-out"
                        style={{ width: `${stats.completionRate}%` }}
                      ></div>
                    </div>
                  </div>
                </div>
              );
            })()}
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

        {/* Search and Filter */}
        {!monthlyView && (
          <div className="bg-gray-800/90 backdrop-blur-sm rounded-2xl p-4 shadow-2xl border border-gray-700">
            <div className="flex flex-col lg:flex-row gap-4">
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
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-3 text-gray-400 hover:text-white"
                  >
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>
              
              <div className="flex flex-wrap gap-2 lg:gap-0 lg:rounded-xl lg:overflow-hidden lg:border lg:border-gray-700">
                {['today', 'pending', 'completed', 'expired', 'month'].map((filterType) => (
                  <button
                    key={filterType}
                    onClick={() => setFilter(filterType)}
                    className={`px-4 py-3 text-sm font-medium capitalize transition-all duration-300 lg:border-0 rounded-lg lg:rounded-none ${
                      filter === filterType
                        ? 'bg-white text-black'
                        : 'bg-gray-900 text-gray-400 hover:text-white hover:bg-gray-800 border border-gray-700 lg:border-0'
                    }`}
                  >
                    {filterType === 'month' ? 'This Month' : filterType}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Create Todo Form */}
        {!monthlyView && (
          <form 
            onSubmit={createTodo} 
            className="bg-gray-800/90 backdrop-blur-sm p-6 rounded-2xl shadow-2xl border border-gray-700 hover:border-gray-600 transition-all duration-300"
          >
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-5 lg:gap-6">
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
                  disabled={loading || !isOnline}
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
                  className="w-full p-4 bg-gray-900 border border-gray-700 rounded-xl h-16 lg:h-12 resize-none text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-white/20 focus:border-gray-600 transition-all duration-300 hover:border-gray-600"
                  disabled={loading || !isOnline}
                />
              </div>
              
              <div className="lg:col-span-1">
                <label className="block text-gray-300 text-sm font-semibold mb-2">
                  Due Date *
                </label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full p-4 bg-gray-900 border border-gray-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-white/20 focus:border-gray-600 transition-all duration-300 hover:border-gray-600"
                  required
                  disabled={loading || !isOnline}
                />
              </div>
              
              <div className="lg:col-span-1 flex items-end">
                <button
                  type="submit"
                  disabled={loading || !isOnline || !newTodo.title.trim()}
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
        )}

        {/* FIXED: Todos List with proper button handlers */}
        {!monthlyView && (
          <div className="grid gap-4 sm:gap-6 grid-cols-1 lg:grid-cols-2 xl:grid-cols-3">
            {filteredTodos.map((todo) => (
              <div 
                key={todo._id} 
                className={`group bg-gray-800/90 backdrop-blur-sm p-6 rounded-2xl shadow-2xl border transition-all duration-300 ${
                  todo.expired ? 'border-red-700 bg-red-900/20' : 
                  todo.completed ? 'border-green-700 opacity-60 hover:opacity-80' : 
                  'border-gray-700 hover:border-gray-600 hover:scale-105'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <h3 className={`text-xl font-bold transition-all duration-300 break-words ${
                        todo.expired ? 'line-through text-red-400' :
                        todo.completed ? 'line-through text-gray-500' : 
                        'text-white group-hover:text-gray-300'
                      }`}>
                        {todo.title}
                      </h3>
                      
                      {todo.description && (
                        <p className={`text-sm leading-relaxed mt-2 transition-all duration-300 break-words ${
                          todo.expired ? 'text-red-300' :
                          todo.completed ? 'text-gray-600' : 'text-gray-400'
                        }`}>
                          {todo.description}
                        </p>
                      )}
                    </div>
                    
                    <div className={`ml-3 px-3 py-1 rounded-full text-xs font-bold border transition-all duration-300 flex-shrink-0 ${
                      todo.expired ? 'bg-red-900 text-red-300 border-red-700' :
                      todo.completed ? 'bg-green-900 text-green-300 border-green-700' : 
                      'bg-gray-900 text-white border-gray-600'
                    }`}>
                      {todo.expired ? '⚠️ Expired' :
                       todo.completed ? '✓ Done' : '○ Pending'}
                    </div>
                  </div>
                  
                  {/* CRITICAL FIX: Action Buttons with clean update calls */}
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        console.log('🔘 Complete button clicked for:', todo._id);
                        // ONLY send the specific field, not entire object
                        updateTodo(todo._id, { completed: !todo.completed });
                      }}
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
                  
                  <div className="pt-3 border-t border-gray-700 text-xs text-gray-500 space-y-1">
                    <div className="flex justify-between items-center">
                      <span>📅 Due: {todo.dueDate ? new Date(todo.dueDate).toLocaleDateString() : 'No due date'}</span>
                      {todo.updatedAt && todo.createdAt && todo.updatedAt !== todo.createdAt && (
                        <span>🔄 Updated</span>
                      )}
                    </div>
                    {todo.expired && (
                      <div className="text-red-400 font-medium">
                        ⚠️ Task expired - not completed on time
                      </div>
                    )}
                    {todo.createdAt && (
                      <div className="text-gray-600">
                        Created: {new Date(todo.createdAt).toLocaleDateString()}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Empty State */}
        {filteredTodos.length === 0 && !fetching && !monthlyView && (
          <div className="text-center py-16">
            <div className="bg-gray-800/90 backdrop-blur-sm rounded-2xl p-12 shadow-2xl border border-gray-700 max-w-md mx-auto">
              <div className="text-6xl mb-6">
                {filter === 'expired' ? '⚠️' : 
                 filter === 'completed' ? '✅' :
                 filter === 'month' ? '📅' : 
                 searchQuery ? '🔍' : '📝'}
              </div>
              <h3 className="text-2xl font-bold text-white mb-4">
                {searchQuery ? 'No matching todos' : 
                 filter === 'expired' ? 'No expired tasks' :
                 filter === 'completed' ? 'No completed tasks' :
                 filter === 'month' ? 'No tasks this month' :
                 filter === 'date' ? 'No tasks for this date' :
                 'No todos for today!'}
              </h3>
              <p className="text-gray-400 leading-relaxed">
                {searchQuery 
                  ? `No todos found matching "${searchQuery}"`
                  : filter === 'expired' 
                  ? 'Great! You have no expired tasks.'
                  : filter === 'completed'
                  ? 'No tasks completed yet. Keep working!'
                  : filter === 'month'
                  ? 'No tasks for this month. Start planning!'
                  : filter === 'date'
                  ? 'No tasks scheduled for this date. Create one above!'
                  : 'Create your first task for today to get started.'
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
          <div className="fixed bottom-4 right-4 bg-gray-900 border border-gray-700 text-white px-4 py-2 rounded-xl shadow-2xl z-50">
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
