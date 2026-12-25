import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { toast } from 'react-toastify'
import { analyzeResume, deleteAnalysis, getAnalyses, showAnalysis } from '../features/resume/resumeSlice'

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MIN_JOB_CHARS = 50;
const labelClass = 'block text-xs font-bold text-slate-600 mb-1.5';
const fieldClass = 'w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm text-slate-700 focus:ring-2 focus:ring-teal-500 outline-none';
const cardClass = 'bg-white rounded-2xl shadow-xl shadow-slate-200 border border-slate-100';

const SkillList = ({ title, skills, colour, empty }) => (
  <div>
    <h3 className='text-sm font-bold text-slate-700 mb-2'>{title} ({skills.length})</h3>
    {skills.length === 0 ? <p className='text-sm text-slate-500'>{empty}</p> : (
      <ul className='flex flex-wrap gap-2'>
        {skills.map((skill) => <li key={skill} className={`px-3 py-1 rounded-full text-xs font-semibold ${colour}`}>{skill}</li>)}
      </ul>
    )}
  </div>
);

const copyQuestions = async (questions) => {
  try {
    await navigator.clipboard.writeText(questions.map((question, index) => `${index + 1}. ${question}`).join('\n'));
    toast.success('Questions copied');
  } catch {
    toast.error('Could not copy the questions.');
  }
}

const Result = ({ analysis }) => (
  <section aria-label='Analysis result' className={`${cardClass} p-6 sm:p-8 space-y-6`}>
    <div>
      <p className='text-sm text-slate-500 break-words'>{analysis.jobTitle || 'Job match'} · {analysis.fileName}</p>
      <p className='text-5xl font-black text-teal-700 mt-1'>{analysis.matchScore}%</p>
      <div className='h-2 bg-slate-100 rounded-full mt-3 overflow-hidden'>
        <div className='h-full bg-teal-500' style={{ width: `${analysis.matchScore}%` }} />
      </div>
      <p className='text-xs text-slate-500 mt-2'>Share of the job's skills found in your resume. Required skills count double.</p>
    </div>
    <SkillList title='Skills found' skills={analysis.matchedSkills} colour='bg-teal-50 text-teal-800' empty='None of the listed skills were found.' />
    <SkillList title='Missing required skills' skills={analysis.missingRequired} colour='bg-rose-50 text-rose-800' empty='None missing.' />
    <SkillList title='Missing nice-to-have skills' skills={analysis.missingPreferred} colour='bg-amber-50 text-amber-800' empty='None missing.' />
    <p className='text-sm text-slate-600'>Only add a missing skill to your resume if you really have it.</p>
    {analysis.questions.length > 0 && (
      <div>
        <div className='flex items-center justify-between gap-4 mb-2'>
          <h3 className='text-sm font-bold text-slate-700'>Questions to practise</h3>
          <button type='button' onClick={() => copyQuestions(analysis.questions)} className='text-sm font-semibold text-teal-700 hover:underline'>Copy questions</button>
        </div>
        <ol className='list-decimal pl-5 space-y-2 text-sm text-slate-700'>
          {analysis.questions.map((question, index) => <li key={index}>{question}</li>)}
        </ol>
      </div>
    )}
  </section>
);

const ResumeAnalyzer = () => {
  const dispatch = useDispatch();
  const { analyses, current, isAnalyzing } = useSelector((state) => state.resume);
  const [file, setFile] = useState(null);
  const [jobTitle, setJobTitle] = useState('');
  const [jobDescription, setJobDescription] = useState('');

  useEffect(() => {
    dispatch(getAnalyses()).unwrap().catch((message) => toast.error(message));
  }, [dispatch]);

  const onFileChange = (e) => {
    const chosen = e.target.files[0] || null;
    const problem = chosen && (chosen.type !== 'application/pdf' ? 'Please choose a PDF file.'
      : chosen.size > MAX_FILE_BYTES ? 'The PDF must be smaller than 5 MB.' : '');
    if (problem) {
      toast.error(problem);
      e.target.value = '';
    }
    setFile(problem ? null : chosen);
  }

  const onSubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('jobTitle', jobTitle);
    formData.append('jobDescription', jobDescription);
    formData.append('resumeFile', file);
    try {
      await dispatch(analyzeResume(formData)).unwrap();
    } catch (message) {
      toast.error(message);
    }
  }

  const onDelete = (id) => {
    if (window.confirm('Delete this analysis?')) {
      dispatch(deleteAnalysis(id)).unwrap().catch((message) => toast.error(message));
    }
  }

  const ready = file && jobDescription.trim().length >= MIN_JOB_CHARS && !isAnalyzing;

  return (
    <div className='max-w-5xl mx-auto px-2 sm:px-6 py-6 sm:py-12 space-y-8'>
      <div>
        <h1 className='text-2xl sm:text-4xl font-black text-slate-900 tracking-tight'>Resume Analyzer</h1>
        <p className='text-slate-600 mt-1'>See how well your resume matches a job, and which skills are missing.</p>
      </div>

      <form onSubmit={onSubmit} className={`${cardClass} p-6 sm:p-8 space-y-5`}>
        <div className='grid sm:grid-cols-2 gap-5'>
          <div>
            <label htmlFor='resumeFile' className={labelClass}>Resume (PDF, up to 5 MB)</label>
            <input id='resumeFile' type='file' accept='application/pdf' onChange={onFileChange} className={fieldClass} />
          </div>
          <div>
            <label htmlFor='jobTitle' className={labelClass}>Job title (optional)</label>
            <input id='jobTitle' type='text' maxLength={100} value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} className={fieldClass} />
          </div>
        </div>
        <div>
          <label htmlFor='jobDescription' className={labelClass}>Job description (at least {MIN_JOB_CHARS} characters)</label>
          <textarea id='jobDescription' rows={8} maxLength={8000} value={jobDescription} onChange={(e) => setJobDescription(e.target.value)} className={fieldClass} />
        </div>
        <button type='submit' disabled={!ready} className={`w-full sm:w-auto px-8 h-12 rounded-xl font-bold text-white ${ready ? 'bg-teal-700 hover:bg-teal-800' : 'bg-slate-400 cursor-not-allowed'}`}>
          {isAnalyzing ? 'Analyzing...' : 'Analyze resume'}
        </button>
        <p role='status' className='text-sm text-slate-600'>{isAnalyzing ? 'The AI runs on this computer, so this can take a minute or two.' : ''}</p>
      </form>

      {current && <Result analysis={current} />}

      {analyses.length > 0 && (
        <section className='space-y-3'>
          <h2 className='text-xl font-black text-slate-800'>Past analyses</h2>
          <ul className='space-y-3'>
            {analyses.map((a) => (
              <li key={a._id} className='bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-4'>
                <button onClick={() => dispatch(showAnalysis(a))} className='flex-1 min-w-0 text-left'>
                  <span className='font-bold text-teal-700'>{a.matchScore}%</span>
                  <span className='ml-3 text-sm font-semibold text-slate-700 break-words'>{a.jobTitle || a.fileName}</span>
                  <span className='block text-xs text-slate-500'>{new Date(a.createdAt).toLocaleString()}</span>
                </button>
                <button onClick={() => onDelete(a._id)} aria-label={`Delete analysis for ${a.jobTitle || a.fileName}`} className='text-sm font-semibold text-rose-700 hover:underline'>Delete</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

export default ResumeAnalyzer
