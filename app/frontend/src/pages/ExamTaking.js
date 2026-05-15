import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { examsAPI } from '../utils/api';

function ExamTaking() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const [exam, setExam] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [timeLeft, setTimeLeft] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadExam();
  }, [id]);

  const loadExam = async () => {
    try {
      const res = await examsAPI.getById(id);
      setExam(res.data);
      setQuestions(res.data.questions);

      if (res.data.duration_minutes) {
        setTimeLeft(res.data.duration_minutes * 60);
      }
    } catch (err) {
      toast.error('فشل تحميل الامتحان');
      navigate('/exams');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (timeLeft === null || timeLeft <= 0 || submitted) return;

    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          handleSubmit(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [timeLeft, submitted]);

  const handleSubmit = async (auto = false) => {
    if (submitted) return;
    setSubmitted(true);

    try {
      const res = await examsAPI.submit(id, { answers });
      setScore(res.data.score);
      if (!auto) toast.success('تم تقديم الامتحان بنجاح');
    } catch (err) {
      toast.error(err.response?.data?.error || 'فشل تقديم الامتحان');
      setSubmitted(false);
    }
  };

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  if (loading) return <div className="flex justify-center py-12"><i className="fas fa-spinner fa-spin text-3xl text-blue-600"></i></div>;

  if (submitted) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-lg p-8 max-w-md w-full text-center">
          <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4 ${score !== null && score >= exam?.passing_score ? 'bg-emerald-100' : 'bg-red-100'}`}>
            <i className={`fas ${score !== null && score >= exam?.passing_score ? 'fa-check-circle text-emerald-500' : 'fa-times-circle text-red-500'} text-3xl`}></i>
          </div>
          <h2 className="text-2xl font-bold text-gray-800 mb-2">تم التقديم!</h2>
          <div className="text-5xl font-bold text-blue-600 mb-2">{score ?? 0}</div>
          <p className="text-gray-500 mb-2">من أصل {questions.reduce((sum, q) => sum + (q.points || 1), 0)} درجة</p>
          <p className="text-gray-500 mb-6">{score !== null && score >= exam?.passing_score ? 'مبروك! لقد نجحت في الامتحان' : 'يمكنك تحسين نتيجتك في المرة القادمة'}</p>
          <button onClick={() => navigate('/exams')} className="btn-primary">العودة إلى الامتحانات</button>
        </div>
      </div>
    );
  }

  if (!exam) return null;

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      <div className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-gray-800">{exam.title}</h1>
          <p className="text-xs text-gray-500">{exam.class_name}</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-center">
            <p className="text-xs text-gray-500">الوقت المتبقي</p>
            <p className={`text-xl font-bold font-mono ${timeLeft < 300 ? 'text-red-500' : 'text-blue-600'}`}>
              {timeLeft !== null ? formatTime(timeLeft) : '--:--'}
            </p>
          </div>
          <button onClick={() => handleSubmit()} className="btn-success">تقديم الامتحان</button>
        </div>
      </div>

      <div className="max-w-3xl mx-auto p-6 space-y-4">
        {questions.map((q, i) => (
          <div key={q.id} className="card animate-fadeIn">
            <div className="flex items-start gap-3 mb-3">
              <span className="w-8 h-8 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-sm font-bold">{i + 1}</span>
              <div className="flex-1">
                <p className="font-medium text-gray-800">{q.question_text}</p>
                <p className="text-xs text-gray-400 mt-1">{q.points || 1} درجة</p>
              </div>
            </div>

            {q.question_type === 'multiple_choice' && (
              <div className="space-y-2 mr-11">
                {JSON.parse(q.options || '[]').map((opt, oi) => (
                  <label key={oi} className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${answers[q.id] === opt ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:bg-gray-50'}`}>
                    <input type="radio" name={`q_${q.id}`} value={opt}
                      checked={answers[q.id] === opt}
                      onChange={() => setAnswers({...answers, [q.id]: opt})}
                      className="w-4 h-4 text-blue-600" />
                    <span className="text-sm text-gray-700">{opt}</span>
                  </label>
                ))}
              </div>
            )}

            {q.question_type === 'true_false' && (
              <div className="flex gap-3 mr-11">
                {['صواب', 'خطأ'].map((opt) => (
                  <label key={opt} className={`flex items-center gap-2 p-3 rounded-lg border cursor-pointer flex-1 transition-colors ${answers[q.id] === opt ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:bg-gray-50'}`}>
                    <input type="radio" name={`q_${q.id}`} value={opt}
                      checked={answers[q.id] === opt}
                      onChange={() => setAnswers({...answers, [q.id]: opt})}
                      className="w-4 h-4 text-blue-600" />
                    <span className="text-sm text-gray-700">{opt}</span>
                  </label>
                ))}
              </div>
            )}

            {q.question_type === 'essay' && (
              <div className="mr-11">
                <textarea
                  className="input-field"
                  rows="4"
                  value={answers[q.id] || ''}
                  onChange={(e) => setAnswers({...answers, [q.id]: e.target.value})}
                  placeholder="اكتب إجابتك هنا..."
                />
              </div>
            )}
          </div>
        ))}

        {questions.length === 0 && (
          <div className="text-center py-12 text-gray-400">
            <i className="fas fa-question-circle text-5xl mb-4"></i>
            <p>لا توجد أسئلة في هذا الامتحان</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default ExamTaking;
