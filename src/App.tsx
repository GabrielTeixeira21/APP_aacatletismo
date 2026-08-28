import React, { useState, useEffect, useRef } from 'react';
import { supabase } from './lib/supabase';
import Auth from './Auth';
import { 
  Home, 
  Calendar as CalendarIcon, 
  Dumbbell, 
  Users, 
  User, 
  Trophy, 
  Clock, 
  MapPin, 
  FileText, 
  Plus, 
  CheckCircle2, 
  Shield, 
  Send, 
  Loader2, 
  Check, 
  X, 
  LogOut, 
  Search, 
  Camera, 
  Video,
  Edit3, 
  Upload, 
  FileDown, 
  Trash2,
  ExternalLink,
  UserPlus,
  Lock,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

type Tab = 'inicio' | 'calendario' | 'treino' | 'comunidade' | 'perfil';

const MAX_MEDIA_SIZE_MB = 20;
const MAX_MEDIA_SIZE_BYTES = MAX_MEDIA_SIZE_MB * 1024 * 1024;

const TRAINING_GROUPS = [
  'Todos',
  'Velocidade / Barreiras',
  'Meio-Fundo / Fundo',
  'Saltos',
  'Lançamentos'
];

interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  username: string;
  role: 'ATLETA' | 'TREINADOR' | 'PRESIDENTE' | 'ADMIN';
  specialty: string;
  training_group: string;
  avatar_url?: string;
  bio?: string;
}

interface PersonalBest {
  id: string;
  user_id?: string;
  event_name: string;
  result: string;
  created_at?: string;
}

interface Competition {
  id: string;
  title: string;
  date: string;
  time_range?: string;
  location: string;
  category: string;
  fpa_url?: string;
}

interface EventRegistration {
  id: string;
  competition_id: string;
  athlete_name: string;
  events_requested: string;
  status: 'PENDENTE' | 'ACEITE' | 'RECUSADO';
}

interface TrainingPlan {
  id: string;
  title: string;
  target_group: string;
  date: string;
  time_text?: string;
  location: string;
  warmup?: string;
  main_block?: string;
  cooldown?: string;
  file_url?: string;
  file_name?: string;
  coach_name: string;
}

interface CommunityPost {
  id: string;
  user_id?: string;
  author_name: string;
  author_role: string;
  content: string;
  media_url?: string;
  image_url?: string; // fallback retrocompatibilidade
  created_at: string;
}

export default function App() {
  const [sessionUser, setSessionUser] = useState<any>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(true);

  const [activeTab, setActiveTab] = useState<Tab>('inicio');
  const [pbs, setPbs] = useState<PersonalBest[]>([]);
  const [competitions, setCompetitions] = useState<Competition[]>([]);
  const [registrations, setRegistrations] = useState<EventRegistration[]>([]);
  const [trainings, setTrainings] = useState<TrainingPlan[]>([]);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [allProfiles, setAllProfiles] = useState<UserProfile[]>([]);
  const [loadingData, setLoadingData] = useState<boolean>(false);

  // Filtros
  const [selectedTrainingGroup, setSelectedTrainingGroup] = useState<string>('Todos');
  const [communitySearch, setCommunitySearch] = useState<string>('');
  const [selectedAthleteModal, setSelectedAthleteModal] = useState<UserProfile | null>(null);

  // Modais de Criação / Edição
  const [showCompModal, setShowCompModal] = useState(false);
  const [editingComp, setEditingComp] = useState<Competition | null>(null);
  const [showTrainingModal, setShowTrainingModal] = useState(false);
  const [editingTraining, setEditingTraining] = useState<TrainingPlan | null>(null);
  const [showPostModal, setShowPostModal] = useState(false);
  const [showEditProfileModal, setShowEditProfileModal] = useState(false);
  const [showAddPbModal, setShowAddPbModal] = useState(false);
  const [editingPost, setEditingPost] = useState<CommunityPost | null>(null);

  // Alterar Palavra-passe
  const [showPasswordSection, setShowPasswordSection] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdLoading, setPwdLoading] = useState(false);

  // Inscrições
  const [requestModalComp, setRequestModalComp] = useState<Competition | null>(null);
  const [requestEventsText, setRequestEventsText] = useState('');
  const [manualAddComp, setManualAddComp] = useState<Competition | null>(null);
  const [manualAthleteName, setManualAthleteName] = useState('');
  const [manualAthleteEvents, setManualAthleteEvents] = useState('');
  const [editingRegistration, setEditingRegistration] = useState<EventRegistration | null>(null);
  const [editEventsInput, setEditEventsInput] = useState('');

  // Formulários
  const [newComp, setNewComp] = useState({ title: '', date: '', time_range: '', location: '', category: 'Oficial AAC', fpa_url: '' });
  const [newTrain, setNewTrain] = useState({ title: '', target_group: 'Velocidade / Barreiras', time_text: '', location: 'Estádio Universitário', warmup: '', main_block: '', cooldown: '' });
  const [trainingFile, setTrainingFile] = useState<File | null>(null);
  const [newPostContent, setNewPostContent] = useState('');
  const [postMediaFile, setPostMediaFile] = useState<File | null>(null);
  const [editPostContent, setEditPostContent] = useState('');
  const [uploading, setUploading] = useState(false);

  const [editProfileForm, setEditProfileForm] = useState({ full_name: '', specialty: '', training_group: '', bio: '' });
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [newPbForm, setNewPbForm] = useState({ event_name: '', result: '' });

  const avatarInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSessionUser(session?.user ?? null);
      if (session?.user) fetchUserProfile(session.user.id);
      setAuthChecking(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSessionUser(session?.user ?? null);
      if (session?.user) {
        fetchUserProfile(session.user.id);
      } else {
        setProfile(null);
      }
      setAuthChecking(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  async function fetchUserProfile(userId: string) {
    const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single();
    if (!error && data) {
      setProfile(data);
      setEditProfileForm({
        full_name: data.full_name,
        specialty: data.specialty,
        training_group: data.training_group,
        bio: data.bio || ''
      });
      setSelectedTrainingGroup(data.training_group || 'Todos');
    }
  }

  useEffect(() => {
    if (sessionUser) fetchAppData();
  }, [sessionUser]);

  async function fetchAppData() {
    setLoadingData(true);
    try {
      const [pbsRes, compsRes, regsRes, trainRes, postsRes, profsRes] = await Promise.all([
        supabase.from('personal_bests').select('*').order('event_name', { ascending: true }),
        supabase.from('competitions').select('*').order('date', { ascending: true }),
        supabase.from('event_registrations').select('*').order('created_at', { ascending: false }),
        supabase.from('training_plans').select('*').order('created_at', { ascending: false }),
        supabase.from('community_posts').select('*').order('created_at', { ascending: false }),
        supabase.from('profiles').select('*').order('full_name', { ascending: true })
      ]);

      if (pbsRes.data) setPbs(pbsRes.data);
      if (compsRes.data) setCompetitions(compsRes.data);
      if (regsRes.data) setRegistrations(regsRes.data);
      if (trainRes.data) setTrainings(trainRes.data);
      if (postsRes.data) {
        // Normaliza media_url ou image_url
        const normalized = postsRes.data.map(p => ({
          ...p,
          media_url: p.media_url || p.image_url
        }));
        setPosts(normalized);
      }
      if (profsRes.data) setAllProfiles(profsRes.data);
    } catch (err) {
      console.error('Erro ao procurar dados:', err);
    } finally {
      setLoadingData(false);
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
  }

  async function uploadFile(bucket: string, file: File) {
    const fileExt = file.name.split('.').pop();
    const fileName = `${Date.now()}_${Math.random().toString(36).substring(2, 9)}.${fileExt}`;
    const filePath = `${fileName}`;

    const { error: uploadError } = await supabase.storage.from(bucket).upload(filePath, file);
    if (uploadError) throw uploadError;

    const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);
    return data.publicUrl;
  }

  function isVideoFile(url?: string) {
    if (!url) return false;
    return url.match(/\.(mp4|mov|webm|ogg|m4v)(\?.*)?$/i);
  }

  // Competicoes
  async function handleSaveCompetition(e: React.FormEvent) {
    e.preventDefault();
    if (editingComp) {
      const { data, error } = await supabase.from('competitions').update({
        title: newComp.title,
        date: newComp.date,
        time_range: newComp.time_range.trim() ? newComp.time_range.trim() : 'Horário a definir',
        location: newComp.location,
        category: newComp.category,
        fpa_url: newComp.fpa_url.trim() ? newComp.fpa_url.trim() : null
      }).eq('id', editingComp.id).select();

      if (error) {
        alert('Erro ao atualizar competição: ' + error.message);
      } else if (data) {
        setCompetitions(prev => prev.map(c => c.id === editingComp.id ? data[0] : c));
        setShowCompModal(false);
        setEditingComp(null);
      }
    } else {
      const { data, error } = await supabase.from('competitions').insert([{
        title: newComp.title,
        date: newComp.date,
        time_range: newComp.time_range.trim() ? newComp.time_range.trim() : 'Horário a definir',
        location: newComp.location,
        category: newComp.category,
        fpa_url: newComp.fpa_url.trim() ? newComp.fpa_url.trim() : null
      }]).select();

      if (error) {
        alert('Erro ao criar competição: ' + error.message);
      } else if (data) {
        setCompetitions(prev => [...prev, data[0]]);
        setShowCompModal(false);
      }
    }
    setNewComp({ title: '', date: '', time_range: '', location: '', category: 'Oficial AAC', fpa_url: '' });
  }

  async function handleDeleteCompetition(compId: string) {
    if (!confirm('Tens a certeza que pretendes eliminar esta competição?')) return;
    const { error } = await supabase.from('competitions').delete().eq('id', compId);
    if (error) {
      alert('Erro ao eliminar competição: ' + error.message);
    } else {
      setCompetitions(prev => prev.filter(c => c.id !== compId));
      setRegistrations(prev => prev.filter(r => r.competition_id !== compId));
    }
  }

  // Inscrições
  async function handleSubmitAthleteRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!profile || !requestModalComp || !requestEventsText.trim()) return;

    const { data, error } = await supabase.from('event_registrations').insert([{
      competition_id: requestModalComp.id,
      athlete_name: profile.full_name,
      events_requested: requestEventsText.trim(),
      status: 'PENDENTE'
    }]).select();

    if (error) {
      alert('Erro ao enviar pedido: ' + error.message);
    } else if (data) {
      setRegistrations(prev => [data[0], ...prev]);
      setRequestModalComp(null);
      setRequestEventsText('');
    }
  }

  async function handleManualAddAthlete(e: React.FormEvent) {
    e.preventDefault();
    if (!manualAddComp || !manualAthleteName || !manualAthleteEvents.trim()) return;

    const { data, error } = await supabase.from('event_registrations').insert([{
      competition_id: manualAddComp.id,
      athlete_name: manualAthleteName,
      events_requested: manualAthleteEvents.trim(),
      status: 'ACEITE'
    }]).select();

    if (error) {
      alert('Erro ao inscrever atleta: ' + error.message);
    } else if (data) {
      setRegistrations(prev => [data[0], ...prev]);
      setManualAddComp(null);
      setManualAthleteName('');
      setManualAthleteEvents('');
    }
  }

  async function handleUpdateRegistrationStatus(regId: string, status: 'ACEITE' | 'RECUSADO', updatedEvents?: string) {
    const updatePayload: any = { status };
    if (updatedEvents) updatePayload.events_requested = updatedEvents;

    const { error } = await supabase.from('event_registrations').update(updatePayload).eq('id', regId);
    if (error) {
      alert('Erro ao atualizar inscrição: ' + error.message);
    } else {
      setRegistrations(prev => prev.map(r => r.id === regId ? { ...r, ...updatePayload } : r));
      setEditingRegistration(null);
    }
  }

  async function handleDeleteRegistration(regId: string) {
    if (!confirm('Remover este atleta da competição?')) return;
    const { error } = await supabase.from('event_registrations').delete().eq('id', regId);
    if (error) {
      alert('Erro ao remover atleta: ' + error.message);
    } else {
      setRegistrations(prev => prev.filter(r => r.id !== regId));
    }
  }

  // Treinos
  async function handleSaveTraining(e: React.FormEvent) {
    e.preventDefault();
    setUploading(true);
    try {
      let file_url = editingTraining ? editingTraining.file_url : undefined;
      let file_name = editingTraining ? editingTraining.file_name : undefined;

      if (trainingFile) {
        file_url = await uploadFile('training-files', trainingFile);
        file_name = trainingFile.name;
      }

      const formattedWarmup = newTrain.warmup ? newTrain.warmup.replace(/(\d+),(\d+)/g, '$1.$2') : '';
      const formattedMain = newTrain.main_block ? newTrain.main_block.replace(/(\d+),(\d+)/g, '$1.$2') : '';
      const formattedCooldown = newTrain.cooldown ? newTrain.cooldown.replace(/(\d+),(\d+)/g, '$1.$2') : '';

      if (editingTraining) {
        const { data, error } = await supabase.from('training_plans').update({
          title: newTrain.title,
          target_group: newTrain.target_group,
          time_text: newTrain.time_text.trim() ? newTrain.time_text.trim() : 'Hoje — 18:30',
          location: newTrain.location,
          warmup: formattedWarmup,
          main_block: formattedMain,
          cooldown: formattedCooldown,
          file_url,
          file_name
        }).eq('id', editingTraining.id).select();

        if (error) throw error;
        if (data) {
          setTrainings(prev => prev.map(t => t.id === editingTraining.id ? data[0] : t));
          setShowTrainingModal(false);
          setEditingTraining(null);
        }
      } else {
        const { data, error } = await supabase.from('training_plans').insert([{
          ...newTrain,
          warmup: formattedWarmup,
          main_block: formattedMain,
          cooldown: formattedCooldown,
          time_text: newTrain.time_text.trim() ? newTrain.time_text.trim() : 'Hoje — 18:30',
          file_url,
          file_name,
          coach_name: profile?.full_name || 'Treinador AAC'
        }]).select();

        if (error) throw error;
        if (data) {
          setTrainings(prev => [data[0], ...prev]);
          setShowTrainingModal(false);
        }
      }

      setNewTrain({ title: '', target_group: 'Velocidade / Barreiras', time_text: '', location: 'Estádio Universitário', warmup: '', main_block: '', cooldown: '' });
      setTrainingFile(null);
    } catch (err: any) {
      alert('Erro ao guardar treino: ' + err.message);
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteTraining(trainingId: string) {
    if (!confirm('Tens a certeza que pretendes eliminar este plano de treino?')) return;
    const { error } = await supabase.from('training_plans').delete().eq('id', trainingId);
    if (error) {
      alert('Erro ao eliminar treino: ' + error.message);
    } else {
      setTrainings(prev => prev.filter(t => t.id !== trainingId));
    }
  }

  // Comunidade
  async function handleCreatePost(e: React.FormEvent) {
    e.preventDefault();
    if (!newPostContent.trim() && !postMediaFile) return;
    setUploading(true);

    try {
      let media_url = undefined;
      if (postMediaFile) {
        media_url = await uploadFile('community-media', postMediaFile);
      }

      const { data, error } = await supabase.from('community_posts').insert([{
        user_id: sessionUser.id,
        author_name: profile?.full_name || 'Atleta AAC',
        author_role: profile?.role || 'ATLETA',
        content: newPostContent.trim(),
        media_url
      }]).select();

      if (error) throw error;

      if (data) {
        setPosts(prev => [{ ...data[0], media_url: data[0].media_url || data[0].image_url }, ...prev]);
        setShowPostModal(false);
        setNewPostContent('');
        setPostMediaFile(null);
      }
    } catch (err: any) {
      alert('Erro ao publicar: ' + err.message);
    } finally {
      setUploading(false);
    }
  }

  async function handleUpdatePost(e: React.FormEvent) {
    e.preventDefault();
    if (!editingPost || !editPostContent.trim()) return;
    setUploading(true);

    try {
      const { error } = await supabase
        .from('community_posts')
        .update({ content: editPostContent.trim() })
        .eq('id', editingPost.id);

      if (error) throw error;

      setPosts(prev => prev.map(p => p.id === editingPost.id ? { ...p, content: editPostContent.trim() } : p));
      setEditingPost(null);
    } catch (err: any) {
      alert('Erro ao editar post: ' + err.message);
    } finally {
      setUploading(false);
    }
  }

  async function handleDeletePost(postId: string) {
    if (!confirm('Tens a certeza que queres eliminar este post?')) return;

    const { error } = await supabase.from('community_posts').delete().eq('id', postId);
    if (error) {
      alert('Erro ao eliminar post: ' + error.message);
    } else {
      setPosts(prev => prev.filter(p => p.id !== postId));
    }
  }

  // Perfil & PBs
  async function handleUpdateProfile(e: React.FormEvent) {
    e.preventDefault();
    setUploading(true);

    try {
      let avatar_url = profile?.avatar_url;

      if (avatarFile) {
        avatar_url = await uploadFile('community-media', avatarFile);
      }

      const { error } = await supabase.from('profiles').update({
        full_name: editProfileForm.full_name,
        specialty: editProfileForm.specialty,
        training_group: editProfileForm.training_group,
        bio: editProfileForm.bio,
        avatar_url
      }).eq('id', sessionUser.id);

      if (error) throw error;

      setProfile(prev => prev ? { ...prev, ...editProfileForm, avatar_url } : null);
      setShowEditProfileModal(false);
      setAvatarFile(null);
      setShowPasswordSection(false);
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      alert('Erro ao atualizar perfil: ' + err.message);
    } finally {
      setUploading(false);
    }
  }

  async function handleUpdatePasswordDirect(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 6) {
      alert('A nova palavra-passe tem de ter pelo menos 6 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      alert('As palavras-passe não coincidem.');
      return;
    }

    setPwdLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (error) throw error;

      alert('Palavra-passe alterada com sucesso!');
      setShowPasswordSection(false);
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      alert('Erro ao alterar palavra-passe: ' + err.message);
    } finally {
      setPwdLoading(false);
    }
  }

  async function handleAddPB(e: React.FormEvent) {
    e.preventDefault();
    const cleanResult = newPbForm.result.trim().replace(',', '.');

    const { data, error } = await supabase.from('personal_bests').insert([{
      user_id: sessionUser.id,
      event_name: newPbForm.event_name.trim(),
      result: cleanResult
    }]).select();

    if (error) {
      alert('Erro ao adicionar PB: ' + error.message);
    } else if (data) {
      setPbs(prev => [...prev, data[0]]);
      setShowAddPbModal(false);
      setNewPbForm({ event_name: '', result: '' });
    }
  }

  async function handleDeletePB(id: string) {
    if (!confirm('Queres mesmo eliminar este PB?')) return;
    const { error } = await supabase.from('personal_bests').delete().eq('id', id);
    if (error) {
      alert('Erro ao apagar PB: ' + error.message);
    } else {
      setPbs(prev => prev.filter(p => p.id !== id));
    }
  }

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#0B0B0B] flex items-center justify-center text-white">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
      </div>
    );
  }

  if (!sessionUser) {
    return <Auth onSuccess={() => {}} />;
  }

  const userRole = profile?.role || 'ATLETA';
  const userName = profile?.full_name || 'Atleta AAC';
  const isManager = userRole === 'PRESIDENTE' || userRole === 'ADMIN' || userRole === 'TREINADOR';

  const myPbs = pbs.filter(p => p.user_id === sessionUser.id);

  const athleteGroup = profile?.training_group || 'Velocidade / Barreiras';
  const displayedTrainings = userRole === 'ATLETA'
    ? trainings.filter(t => t.target_group === athleteGroup || t.target_group === 'Geral / Todos')
    : trainings.filter(t => {
        if (selectedTrainingGroup === 'Todos') return true;
        return t.target_group === selectedTrainingGroup || t.target_group === 'Geral / Todos';
      });

  const searchedAthletes = allProfiles.filter(p => 
    p.full_name.toLowerCase().includes(communitySearch.toLowerCase()) ||
    p.username.toLowerCase().includes(communitySearch.toLowerCase()) ||
    p.specialty.toLowerCase().includes(communitySearch.toLowerCase())
  );

  const navItems: { id: Tab; label: string; icon: any }[] = [
    { id: 'inicio', label: 'Início', icon: Home },
    { id: 'calendario', label: 'Calendário', icon: CalendarIcon },
    { id: 'treino', label: 'Treino', icon: Dumbbell },
    { id: 'comunidade', label: 'Comunidade', icon: Users },
    { id: 'perfil', label: 'Perfil', icon: User },
  ];

  return (
    <div className="min-h-screen bg-[#0B0B0B] text-white flex flex-col md:flex-row">
      
      {/* 1. SIDEBAR LATERAL FIXA (PC >= 768px) */}
      <aside className="hidden md:flex flex-col w-64 bg-[#121212] border-r border-[#242424] h-screen sticky top-0 p-5 justify-between shrink-0">
        <div className="space-y-6">
          
          <div className="flex items-center gap-3 px-2">
            <img 
              src="/aac-logo.png" 
              alt="AAC Logo" 
              className="w-10 h-10 object-contain rounded-lg"
            />
            <div>
              <span className="font-black text-base tracking-wider block leading-tight">AAC</span>
              <span className="text-[10px] text-gray-400 font-bold uppercase tracking-widest block">ATLETISMO</span>
            </div>
          </div>

          <div className="p-3 bg-[#181818] border border-[#262626] rounded-2xl flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#242424] overflow-hidden flex items-center justify-center font-bold text-xs shrink-0 border border-white/10">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt="" className="w-full h-full object-cover" />
              ) : (
                userName.substring(0, 2).toUpperCase()
              )}
            </div>
            <div className="overflow-hidden flex-1">
              <p className="font-bold text-xs truncate">{userName}</p>
              <span className="text-[10px] text-blue-400 font-bold flex items-center gap-1">
                <Shield className="w-3 h-3" /> {userRole}
              </span>
            </div>
          </div>

          <nav className="space-y-1.5">
            {navItems.map(item => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition ${
                    isActive 
                      ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' 
                      : 'text-gray-400 hover:text-white hover:bg-[#1A1A1A]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <button
          onClick={handleLogout}
          className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition"
        >
          <LogOut className="w-4 h-4" />
          <span>Terminar Sessão</span>
        </button>
      </aside>

      {/* 2. ÁREA CENTRAL */}
      <div className="flex-1 flex flex-col min-w-0 max-w-full pb-24 md:pb-8">
        
        {/* CABEÇALHO MOBILE */}
        <header className="md:hidden bg-[#141414] border-b border-[#242424] px-4 py-2 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-2.5">
            <img 
              src="/aac-logo.png" 
              alt="AAC Atletismo Logo" 
              className="w-9 h-9 object-contain rounded-lg"
            />
            <div>
              <span className="font-black text-sm tracking-wider block leading-tight">AAC</span>
              <span className="text-[9px] text-gray-400 font-bold uppercase tracking-widest block">ATLETISMO</span>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold bg-blue-500/10 text-blue-400 border border-blue-500/30 px-2 py-0.5 rounded-full flex items-center gap-1">
              <Shield className="w-3 h-3" /> {userRole}
            </span>
            <button 
              onClick={handleLogout}
              title="Terminar Sessão"
              className="p-1 text-gray-400 hover:text-white transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="p-4 md:p-8 max-w-5xl w-full mx-auto space-y-6">
          
          {/* === ABA INÍCIO === */}
          {activeTab === 'inicio' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between pt-1">
                <div>
                  <p className="text-xs text-gray-400 font-medium tracking-wider uppercase">
                    {profile?.training_group || 'AAC Atletismo'}
                  </p>
                  <h1 className="text-2xl md:text-3xl font-black tracking-tight mt-0.5">
                    OLÁ, {userName.split(' ')[0].toUpperCase()} 👋
                  </h1>
                </div>
                <div 
                  onClick={() => setActiveTab('perfil')}
                  className="w-12 h-12 md:w-14 md:h-14 rounded-full border-2 border-white/20 bg-[#1F1F1F] overflow-hidden flex items-center justify-center font-bold text-base cursor-pointer hover:border-blue-500 transition"
                >
                  {profile?.avatar_url ? (
                    <img src={profile.avatar_url} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (
                    userName.substring(0, 2).toUpperCase()
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* Próximo Treino */}
                <div className="bg-[#141414] border border-[#262626] rounded-2xl p-5 relative overflow-hidden flex flex-col justify-between">
                  <div>
                    <span className="text-[10px] font-bold tracking-widest text-blue-400 uppercase bg-blue-500/10 px-2 py-0.5 rounded-md border border-blue-500/20">
                      Próximo Treino • {profile?.training_group}
                    </span>
                    <h2 className="text-xl font-black mt-2">{displayedTrainings[0]?.title || 'Treino Programado'}</h2>
                    
                    <div className="flex items-center gap-4 text-xs text-gray-300 mt-2">
                      <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-gray-400" /> {displayedTrainings[0]?.time_text || 'Hoje — 18:30'}</span>
                      <span className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-gray-400" /> {displayedTrainings[0]?.location || 'Estádio Univ.'}</span>
                    </div>

                    {displayedTrainings[0]?.file_url && (
                      <div className="mt-3 flex items-center gap-2 p-2 rounded-lg bg-[#1F1F1F] text-xs">
                        <FileText className="w-4 h-4 text-blue-400 shrink-0" />
                        <span className="truncate flex-1">{displayedTrainings[0].file_name || 'Ficheiro anexo'}</span>
                        <a 
                          href={displayedTrainings[0].file_url} 
                          target="_blank" 
                          rel="noreferrer" 
                          className="bg-blue-600 hover:bg-blue-500 text-white font-bold px-2.5 py-1 rounded flex items-center gap-1 text-[10px]"
                        >
                          <FileDown className="w-3.5 h-3.5" /> Abrir
                        </a>
                      </div>
                    )}
                  </div>

                  <button 
                    onClick={() => setActiveTab('treino')}
                    className="w-full mt-4 bg-white text-black font-bold text-xs py-2.5 rounded-xl hover:bg-gray-200 transition uppercase tracking-wider"
                  >
                    Ver Treino Completo
                  </button>
                </div>

                {/* Próxima Competição */}
                <div className="bg-[#141414] border border-[#242424] rounded-2xl p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold tracking-widest text-gray-400 uppercase">Próxima Competição</span>
                      <span className="text-[11px] bg-[#1F1F1F] text-gray-300 px-2 py-0.5 rounded font-mono">
                        {competitions[0]?.date ? new Date(competitions[0].date).toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' }).toUpperCase() : 'BREVEMENTE'}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold mt-2">{competitions[0]?.title || 'A aguardar calendário'}</h3>
                    <p className="text-xs text-gray-400 flex items-center gap-1 mt-1">
                      <MapPin className="w-3.5 h-3.5" /> {competitions[0]?.location || 'Pista de Atletismo'}
                    </p>
                  </div>

                  <button 
                    onClick={() => setActiveTab('calendario')}
                    className="w-full mt-4 bg-[#1F1F1F] hover:bg-[#252525] border border-[#2E2E2E] text-white font-bold text-xs py-2.5 rounded-xl transition uppercase tracking-wider"
                  >
                    Ver Calendário Completo
                  </button>
                </div>

              </div>

              {/* Melhores Resultados */}
              <div className="space-y-3 pt-2">
                <div className="flex justify-between items-center">
                  <h3 className="text-xs font-bold tracking-wider text-gray-400 uppercase flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5 text-yellow-500" /> Os teus Melhores Resultados
                  </h3>
                  <button 
                    onClick={() => setShowAddPbModal(true)}
                    className="text-[10px] text-blue-400 hover:underline font-bold flex items-center gap-0.5"
                  >
                    <Plus className="w-3.5 h-3.5" /> Adicionar
                  </button>
                </div>

                {myPbs.length === 0 ? (
                  <div className="text-center py-6 bg-[#141414] rounded-xl border border-[#242424] text-xs text-gray-500">
                    Nenhum recorde registado. Clica em "+ Adicionar".
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                    {myPbs.map((pb) => (
                      <div key={pb.id} className="bg-[#141414] border border-[#242424] p-3.5 rounded-xl text-center relative group">
                        <p className="text-[10px] font-bold uppercase text-gray-400">{pb.event_name}</p>
                        <p className="text-lg font-black tracking-tight mt-0.5 text-white">{pb.result}</p>
                        <button 
                          onClick={() => handleDeletePB(pb.id)}
                          className="absolute top-1.5 right-1.5 text-gray-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* === ABA CALENDÁRIO === */}
          {activeTab === 'calendario' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h1 className="text-xl md:text-2xl font-black tracking-tight">CALENDÁRIO</h1>
                {isManager && (
                  <button 
                    onClick={() => {
                      setEditingComp(null);
                      setNewComp({ title: '', date: '', time_range: '', location: '', category: 'Oficial AAC', fpa_url: '' });
                      setShowCompModal(true);
                    }}
                    className="bg-white text-black text-xs font-bold px-3.5 py-2 rounded-xl flex items-center gap-1 hover:bg-gray-200 transition"
                  >
                    <Plus className="w-3.5 h-3.5" /> Nova Prova
                  </button>
                )}
              </div>

              {competitions.length === 0 && !loadingData && (
                <div className="text-center py-10 text-gray-500 text-xs bg-[#141414] rounded-2xl border border-[#242424]">
                  Nenhuma prova registada no calendário.
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {competitions.map((comp) => {
                  const myReg = registrations.find(r => r.competition_id === comp.id && r.athlete_name === userName);
                  const acceptedAthletes = registrations.filter(r => r.competition_id === comp.id && r.status === 'ACEITE');
                  const pendingRequests = registrations.filter(r => r.competition_id === comp.id && r.status === 'PENDENTE');

                  return (
                    <div key={comp.id} className="bg-[#141414] border border-[#242424] rounded-2xl p-5 space-y-3.5 relative flex flex-col justify-between">
                      <div>
                        <div className="flex justify-between items-start">
                          <span className="text-[10px] font-bold text-blue-400 uppercase tracking-widest bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">
                            {comp.category}
                          </span>
                          
                          {isManager && (
                            <div className="flex items-center gap-1">
                              <button 
                                onClick={() => {
                                  setEditingComp(comp);
                                  setNewComp({
                                    title: comp.title,
                                    date: comp.date,
                                    time_range: comp.time_range === 'Horário a definir' ? '' : (comp.time_range || ''),
                                    location: comp.location,
                                    category: comp.category,
                                    fpa_url: comp.fpa_url || ''
                                  });
                                  setShowCompModal(true);
                                }}
                                className="text-gray-400 hover:text-white p-1 rounded bg-[#1F1F1F] transition"
                                title="Editar dados da prova"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button 
                                onClick={() => handleDeleteCompetition(comp.id)}
                                className="text-gray-400 hover:text-red-400 p-1 rounded bg-[#1F1F1F] transition"
                                title="Eliminar prova"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>

                        <h2 className="text-lg font-black mt-1.5">{comp.title}</h2>
                        <p className="text-xs text-gray-400 flex items-center gap-1.5 mt-1">
                          <CalendarIcon className="w-3.5 h-3.5" /> {comp.date} {comp.time_range ? `• ${comp.time_range}` : ''}
                        </p>
                        <p className="text-xs text-gray-400 flex items-center gap-1.5 mt-0.5">
                          <MapPin className="w-3.5 h-3.5" /> {comp.location}
                        </p>
                      </div>

                      {comp.fpa_url && (
                        <a 
                          href={comp.fpa_url.startsWith('http') ? comp.fpa_url : `https://${comp.fpa_url}`}
                          target="_blank" 
                          rel="noreferrer"
                          className="flex items-center justify-between p-2.5 rounded-xl bg-[#1A1A1A] border border-[#2E2E2E] hover:border-blue-500/40 transition group"
                        >
                          <div className="flex items-center gap-2">
                            <ExternalLink className="w-4 h-4 text-blue-400 shrink-0" />
                            <span className="text-xs font-bold text-gray-200 group-hover:text-blue-400 transition">Ver Provas e Horários (FPA)</span>
                          </div>
                          <span className="text-[10px] text-gray-400 group-hover:text-white uppercase font-bold">Abrir ↗</span>
                        </a>
                      )}

                      {!myReg && (
                        <button 
                          onClick={() => {
                            setRequestModalComp(comp);
                            setRequestEventsText(profile?.specialty || '');
                          }}
                          className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs py-2.5 rounded-xl transition flex items-center justify-center gap-1.5"
                        >
                          <Send className="w-3.5 h-3.5" /> Pedir Inscrição
                        </button>
                      )}

                      {myReg && myReg.status === 'PENDENTE' && (
                        <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-3 text-xs text-yellow-300 flex items-center justify-between">
                          <div>
                            <p className="font-bold">⏳ Pedido enviado</p>
                            <p className="text-[11px] text-yellow-400/80">Provas solicitadas: {myReg.events_requested}</p>
                          </div>
                          <button 
                            onClick={() => handleDeleteRegistration(myReg.id)}
                            className="text-[10px] text-red-400 hover:underline font-bold"
                          >
                            Cancelar
                          </button>
                        </div>
                      )}

                      {myReg && myReg.status === 'ACEITE' && (
                        <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-3 text-xs text-green-400 flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-green-400 shrink-0" />
                          <div>
                            <span className="font-bold">Inscrição Confirmada!</span>
                            <p className="text-[11px] text-green-300">Provas: {myReg.events_requested}</p>
                          </div>
                        </div>
                      )}

                      {isManager && (
                        <div className="border-t border-[#242424] pt-3 space-y-3">
                          <button 
                            onClick={() => {
                              setManualAddComp(comp);
                              setManualAthleteName(allProfiles.filter(p => p.role === 'ATLETA')[0]?.full_name || '');
                              setManualAthleteEvents('');
                            }}
                            className="w-full bg-[#1A1A1A] hover:bg-[#222222] border border-[#2E2E2E] text-gray-300 hover:text-white text-xs font-bold py-2 rounded-xl flex items-center justify-center gap-1.5 transition"
                          >
                            <UserPlus className="w-3.5 h-3.5 text-blue-400" /> Inscrever Atleta Manualmente
                          </button>

                          {pendingRequests.length > 0 && (
                            <div className="space-y-1.5">
                              <p className="text-[10px] font-bold text-yellow-400 uppercase">Pedidos Pendentes ({pendingRequests.length}):</p>
                              {pendingRequests.map(req => (
                                <div key={req.id} className="flex justify-between items-center bg-[#1A1A1A] p-2.5 rounded-xl border border-yellow-500/20 text-xs">
                              <div>
                                <p className="font-bold text-white">{req.athlete_name}</p>
                                <p className="text-[10px] text-yellow-300">{req.events_requested}</p>
                              </div>
                              <div className="flex items-center gap-1">
                                <button 
                                  onClick={() => {
                                    setEditingRegistration(req);
                                    setEditEventsInput(req.events_requested);
                                  }}
                                  title="Editar provas pedidas"
                                  className="bg-[#242424] hover:bg-[#2E2E2E] p-1.5 rounded text-gray-300"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button 
                                  onClick={() => handleUpdateRegistrationStatus(req.id, 'ACEITE')}
                                  title="Aprovar inscrição"
                                  className="bg-green-600 hover:bg-green-500 p-1.5 rounded text-white"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                                <button 
                                  onClick={() => handleUpdateRegistrationStatus(req.id, 'RECUSADO')}
                                  title="Recusar"
                                  className="bg-red-600 hover:bg-red-500 p-1.5 rounded text-white"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="border-t border-[#242424] pt-3">
                    <p className="text-[11px] font-bold text-gray-400 uppercase mb-2">Atletas AAC Confirmados ({acceptedAthletes.length})</p>
                    {acceptedAthletes.length === 0 ? (
                      <p className="text-[11px] text-gray-500 italic">Nenhum atleta confirmado.</p>
                    ) : (
                      <div className="space-y-1.5 text-xs">
                        {acceptedAthletes.map(ath => (
                          <div key={ath.id} className="flex justify-between items-center py-1.5 px-2.5 rounded-xl bg-[#1A1A1A]">
                            <div>
                              <span className="font-bold text-white block">{ath.athlete_name}</span>
                              <span className="text-[10px] text-blue-400">{ath.events_requested}</span>
                            </div>
                            {isManager && (
                              <div className="flex items-center gap-1">
                                <button 
                                  onClick={() => {
                                    setEditingRegistration(ath);
                                    setEditEventsInput(ath.events_requested);
                                  }}
                                  title="Alterar provas"
                                  className="p-1 text-gray-400 hover:text-white"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button 
                                  onClick={() => handleDeleteRegistration(ath.id)}
                                  title="Remover atleta da prova"
                                  className="p-1 text-gray-400 hover:text-red-400"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* === ABA TREINO === */}
      {activeTab === 'treino' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl md:text-2xl font-black tracking-tight">TREINO</h1>
              <p className="text-[11px] text-blue-400 font-bold uppercase">{profile?.training_group}</p>
            </div>
            {isManager && (
              <button 
                onClick={() => {
                  setEditingTraining(null);
                  setNewTrain({ title: '', target_group: 'Velocidade / Barreiras', time_text: '', location: 'Estádio Universitário', warmup: '', main_block: '', cooldown: '' });
                  setTrainingFile(null);
                  setShowTrainingModal(true);
                }}
                className="bg-white text-black text-xs font-bold px-3.5 py-2 rounded-xl flex items-center gap-1 hover:bg-gray-200 transition"
              >
                <Plus className="w-3.5 h-3.5" /> Novo Treino
              </button>
            )}
          </div>

          {userRole !== 'ATLETA' && (
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
              {TRAINING_GROUPS.map((grp) => (
                <button
                  key={grp}
                  onClick={() => setSelectedTrainingGroup(grp)}
                  className={`text-xs px-3.5 py-1.5 rounded-full font-bold whitespace-nowrap transition ${
                    selectedTrainingGroup === grp
                      ? 'bg-blue-600 text-white'
                      : 'bg-[#141414] border border-[#242424] text-gray-400 hover:text-white'
                  }`}
                >
                  {grp}
                </button>
              ))}
            </div>
          )}

          {displayedTrainings.length === 0 ? (
            <div className="text-center py-10 text-gray-500 text-xs bg-[#141414] rounded-2xl border border-[#242424]">
              Nenhum treino disponível para o teu grupo no momento.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {displayedTrainings.map((t) => (
                <div key={t.id} className="bg-[#141414] border border-[#242424] rounded-2xl p-5 space-y-3.5 relative group flex flex-col justify-between">
                  <div>
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="text-[10px] font-bold text-blue-400 uppercase tracking-widest bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">
                          {t.target_group}
                        </span>
                        <h2 className="text-lg font-black mt-1.5">{t.title}</h2>
                        <p className="text-xs text-gray-400 mt-0.5">{t.time_text || 'Horário normal'} • {t.location}</p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] bg-[#1F1F1F] text-gray-400 px-2 py-1 rounded font-medium">
                          {t.coach_name}
                        </span>
                        {(userRole === 'TREINADOR' || userRole === 'ADMIN' || userRole === 'PRESIDENTE') && (
                          <>
                            <button 
                              onClick={() => {
                                setEditingTraining(t);
                                setNewTrain({
                                  title: t.title,
                                  target_group: t.target_group,
                                  time_text: t.time_text === 'Hoje — 18:30' ? '' : (t.time_text || ''),
                                  location: t.location,
                                  warmup: t.warmup || '',
                                  main_block: t.main_block || '',
                                  cooldown: t.cooldown || ''
                                });
                                setShowTrainingModal(true);
                              }}
                              title="Editar plano de treino"
                              className="p-1.5 rounded-lg bg-[#1F1F1F] text-gray-300 hover:text-white transition"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button 
                              onClick={() => handleDeleteTraining(t.id)}
                              title="Eliminar este treino"
                              className="p-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {t.file_url && (
                      <div className="flex items-center justify-between p-3 rounded-xl bg-blue-950/20 border border-blue-800/30 mt-3">
                        <div className="flex items-center gap-2 overflow-hidden">
                          <FileText className="w-5 h-5 text-blue-400 shrink-0" />
                          <span className="text-xs font-bold truncate text-gray-200">{t.file_name || 'Documento do Treino (PDF)'}</span>
                        </div>
                        <a 
                          href={t.file_url} 
                          target="_blank" 
                          rel="noreferrer" 
                          download
                          className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition shrink-0 ml-2"
                        >
                          <FileDown className="w-3.5 h-3.5" /> Download
                        </a>
                      </div>
                    )}

                    {(t.warmup || t.main_block || t.cooldown) && (
                      <div className="space-y-2 text-xs pt-2">
                        {t.warmup && (
                          <div className="bg-[#1A1A1A] p-2.5 rounded-xl border-l-2 border-yellow-500">
                            <p className="font-bold text-yellow-400 uppercase text-[10px]">Aquecimento</p>
                            <p className="mt-0.5 text-gray-200">{t.warmup}</p>
                          </div>
                        )}
                        {t.main_block && (
                          <div className="bg-[#1A1A1A] p-2.5 rounded-xl border-l-2 border-blue-500">
                            <p className="font-bold text-blue-400 uppercase text-[10px]">Bloco Principal</p>
                            <p className="mt-0.5 font-bold text-white">{t.main_block}</p>
                          </div>
                        )}
                        {t.cooldown && (
                          <div className="bg-[#1A1A1A] p-2.5 rounded-xl border-l-2 border-green-500">
                            <p className="font-bold text-green-400 uppercase text-[10px]">Volta à Calma</p>
                            <p className="mt-0.5 text-gray-200">{t.cooldown}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* === ABA COMUNIDADE === */}
      {activeTab === 'comunidade' && (
        <div className="space-y-4 max-w-2xl mx-auto">
          <div className="flex items-center justify-between">
            <h1 className="text-xl md:text-2xl font-black tracking-tight">COMUNIDADE</h1>
            <button 
              onClick={() => setShowPostModal(true)}
              className="bg-white text-black text-xs font-bold px-3.5 py-2 rounded-xl flex items-center gap-1 hover:bg-gray-200 transition"
            >
              <Plus className="w-3.5 h-3.5" /> Publicar
            </button>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-gray-500 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="Pesquisar atletas por nome, @user ou prova..."
              value={communitySearch}
              onChange={(e) => setCommunitySearch(e.target.value)}
              className="w-full bg-[#141414] border border-[#242424] rounded-xl px-3.5 py-2.5 pl-10 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          {communitySearch.trim().length > 0 && (
            <div className="bg-[#141414] border border-[#242424] rounded-xl p-3.5 space-y-2">
              <p className="text-[10px] font-bold text-gray-400 uppercase">Atletas Encontrados ({searchedAthletes.length})</p>
              {searchedAthletes.length === 0 ? (
                <p className="text-xs text-gray-500 italic">Nenhum atleta encontrado.</p>
              ) : (
                <div className="space-y-2">
                  {searchedAthletes.map(ath => (
                    <div 
                      key={ath.id} 
                      onClick={() => setSelectedAthleteModal(ath)}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-[#1A1A1A] hover:bg-[#222222] cursor-pointer transition"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-full bg-[#2E2E2E] overflow-hidden flex items-center justify-center font-bold text-xs">
                          {ath.avatar_url ? <img src={ath.avatar_url} alt="" className="w-full h-full object-cover" /> : ath.full_name.substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-bold text-xs">{ath.full_name}</p>
                          <p className="text-[10px] text-gray-400">@{ath.username} • {ath.specialty}</p>
                        </div>
                      </div>
                      <span className="text-[10px] text-blue-400 font-bold uppercase">Ver Perfil</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Feed de Posts com Suporte a Vídeo e Imagem */}
          <div className="space-y-4">
            {posts.map((post) => {
              const isMyPost = post.user_id === sessionUser.id;
              const canDelete = isMyPost || userRole === 'ADMIN' || userRole === 'PRESIDENTE';

              return (
                <div key={post.id} className="bg-[#141414] border border-[#242424] rounded-2xl p-5 space-y-3.5 relative">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-[#242424] font-bold flex items-center justify-center text-xs overflow-hidden">
                        {post.author_name.substring(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <h3 className="font-bold text-sm">{post.author_name}</h3>
                        <p className="text-[10px] text-gray-400">
                          {new Date(post.created_at).toLocaleDateString('pt-PT')} • {post.author_role}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      {isMyPost && (
                        <button 
                          onClick={() => {
                            setEditingPost(post);
                            setEditPostContent(post.content);
                          }}
                          title="Editar publicação"
                          className="p-1.5 rounded-lg bg-[#1F1F1F] text-gray-300 hover:text-white transition"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {canDelete && (
                        <button 
                          onClick={() => handleDeletePost(post.id)}
                          title="Eliminar publicação"
                          className="p-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {post.content && (
                    <p className="text-xs text-gray-200 leading-relaxed whitespace-pre-wrap">{post.content}</p>
                  )}

                  {/* Renderização Inteligente de Vídeo ou Imagem */}
                  {post.media_url && (
                    <div className="rounded-xl overflow-hidden border border-[#242424] max-h-96 bg-black flex items-center justify-center">
                      {isVideoFile(post.media_url) ? (
                        <video 
                          src={post.media_url} 
                          controls 
                          playsInline 
                          preload="metadata"
                          className="w-full max-h-96 object-contain rounded-xl"
                        />
                      ) : (
                        <img 
                          src={post.media_url} 
                          alt="Post" 
                          className="w-full max-h-96 object-contain" 
                        />
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* === ABA PERFIL === */}
      {activeTab === 'perfil' && (
        <div className="space-y-6 max-w-2xl mx-auto">
          <div className="text-center py-7 bg-[#141414] border border-[#242424] rounded-2xl relative">
            
            <button 
              onClick={() => setShowEditProfileModal(true)}
              className="absolute top-4 right-4 bg-[#1F1F1F] border border-[#2E2E2E] text-gray-300 hover:text-white px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition"
            >
              <Edit3 className="w-3.5 h-3.5" /> Editar Perfil
            </button>

            <div className="w-24 h-24 rounded-full bg-[#242424] mx-auto border-2 border-white/20 flex items-center justify-center font-black text-2xl overflow-hidden shadow-lg mt-2">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                userName.substring(0, 2).toUpperCase()
              )}
            </div>
            <h2 className="text-xl md:text-2xl font-black mt-3.5">{userName}</h2>
            <p className="text-xs text-blue-400 font-bold uppercase tracking-wider mt-0.5">
              @{profile?.username} • {profile?.specialty}
            </p>
            <p className="text-[11px] text-gray-400 font-medium mt-1">
              {profile?.training_group}
            </p>
            <p className="text-xs text-gray-300 px-8 mt-3.5 italic max-w-lg mx-auto">
              "{profile?.bio || 'Atleta da Secção de Atletismo da AAC.'}"
            </p>
          </div>

          <div className="bg-[#141414] border border-[#242424] rounded-2xl p-5 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400">Os teus Recordes Pessoais (PBs)</h3>
              <button 
                onClick={() => setShowAddPbModal(true)}
                className="text-xs text-blue-400 font-bold hover:underline flex items-center gap-0.5"
              >
                <Plus className="w-3.5 h-3.5" /> Adicionar
              </button>
            </div>

            {myPbs.length === 0 ? (
              <p className="text-xs text-gray-500 italic py-3 text-center">Nenhum PB inserido.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                {myPbs.map((pb) => (
                  <div key={pb.id} className="flex justify-between p-3 rounded-xl bg-[#1A1A1A] items-center">
                    <span className="font-bold">{pb.event_name}</span>
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-black text-sm text-white">{pb.result}</span>
                      <button onClick={() => handleDeletePB(pb.id)} className="text-gray-500 hover:text-red-400">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      </main>
    </div>

    {/* 3. MODAIS */}

    {/* MODAL: NOVO POST NA COMUNIDADE COM LIMITE DE 20MB */}
    {showPostModal && (
      <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="bg-[#141414] border border-[#2E2E2E] rounded-2xl p-5 w-full max-w-sm space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="font-black text-sm uppercase">Publicar na Comunidade</h3>
            <button onClick={() => {
              setShowPostModal(false);
              setPostMediaFile(null);
            }}><X className="w-4 h-4 text-gray-400" /></button>
          </div>

          <form onSubmit={handleCreatePost} className="space-y-3 text-xs">
            <textarea 
              rows={3} 
              placeholder="Partilha novidades, vídeos de treinos ou fotos com a equipa..." 
              value={newPostContent} 
              onChange={e => setNewPostContent(e.target.value)} 
              className="w-full bg-[#1F1F1F] border border-[#2E2E2E] rounded-xl p-3 text-white focus:outline-none focus:border-blue-500"
            />

            <div className="p-3 rounded-xl bg-[#1A1A1A] border border-[#2E2E2E] space-y-2">
              <label className="text-[10px] uppercase font-bold text-gray-400 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-blue-400" />
                  <Video className="w-3.5 h-3.5 text-purple-400" />
                  Foto ou Vídeo
                </span>
                <span className="text-[9px] text-gray-500">Máx: {MAX_MEDIA_SIZE_MB}MB</span>
              </label>

              <input 
                type="file" 
                accept="image/*,video/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (file.size > MAX_MEDIA_SIZE_BYTES) {
                    alert(`O ficheiro tem ${(file.size / (1024 * 1024)).toFixed(1)}MB e ultrapassa o limite de ${MAX_MEDIA_SIZE_MB}MB. Por favor escolhe um clipe ou imagem mais leve.`);
                    e.target.value = '';
                    setPostMediaFile(null);
                    return;
                  }
                  setPostMediaFile(file);
                }}
                className="w-full text-[11px] text-gray-400 file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-[10px] file:font-bold file:bg-blue-600 file:text-white cursor-pointer"
              />

              {postMediaFile && (
                <p className="text-[10px] text-green-400 font-medium">
                  ✓ Ficheiro selecionado: {postMediaFile.name} ({(postMediaFile.size / (1024 * 1024)).toFixed(1)}MB)
                </p>
              )}
            </div>

            <button type="submit" disabled={uploading} className="w-full bg-blue-600 hover:bg-blue-500 text-white font-black py-2.5 rounded-xl uppercase tracking-wider flex items-center justify-center gap-2">
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Publicar Mensagem'}
            </button>
          </form>
        </div>
      </div>
    )}

    {/* MODAL: EDITAR POST NA COMUNIDADE */}
    {editingPost && (
      <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="bg-[#141414] border border-[#2E2E2E] rounded-2xl p-5 w-full max-w-sm space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="font-black text-sm uppercase">Editar Publicação</h3>
            <button onClick={() => setEditingPost(null)}><X className="w-4 h-4 text-gray-400" /></button>
          </div>

          <form onSubmit={handleUpdatePost} className="space-y-3 text-xs">
            <textarea 
              rows={4} 
              required
              value={editPostContent} 
              onChange={e => setEditPostContent(e.target.value)} 
              className="w-full bg-[#1F1F1F] border border-[#2E2E2E] rounded-xl p-3 text-white focus:outline-none focus:border-blue-500"
            />

            <button type="submit" disabled={uploading} className="w-full bg-blue-600 hover:bg-blue-500 text-white font-black py-2.5 rounded-xl uppercase tracking-wider flex items-center justify-center gap-2">
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Guardar Alterações'}
            </button>
          </form>
        </div>
      </div>
    )}

    {/* MODAL: EDITAR PERFIL */}
    {showEditProfileModal && (
      <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="bg-[#141414] border border-[#2E2E2E] rounded-2xl p-5 w-full max-w-sm space-y-4 max-h-[90vh] overflow-y-auto">
          <div className="flex justify-between items-center">
            <h3 className="font-black text-sm uppercase">Editar Perfil</h3>
            <button onClick={() => {
              setShowEditProfileModal(false);
              setShowPasswordSection(false);
            }}><X className="w-4 h-4 text-gray-400" /></button>
          </div>

          <form onSubmit={handleUpdateProfile} className="space-y-3 text-xs">
            <div className="flex flex-col items-center gap-2 pb-2">
              <div 
                onClick={() => avatarInputRef.current?.click()}
                className="w-16 h-16 rounded-full bg-[#1F1F1F] border border-[#2E2E2E] flex items-center justify-center cursor-pointer overflow-hidden relative group"
              >
                {avatarFile ? (
                  <img src={URL.createObjectURL(avatarFile)} alt="Preview" className="w-full h-full object-cover" />
                ) : profile?.avatar_url ? (
                  <img src={profile.avatar_url} alt="Current" className="w-full h-full object-cover" />
                ) : (
                  <Camera className="w-5 h-5 text-gray-400" />
                )}
                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                  <Upload className="w-4 h-4 text-white" />
                </div>
              </div>
              <input 
                type="file" 
                ref={avatarInputRef} 
                accept="image/*" 
                className="hidden" 
                onChange={(e) => e.target.files?.[0] && setAvatarFile(e.target.files[0])} 
              />
              <span className="text-[10px] text-gray-400 font-bold">Clica na foto para alterar</span>
            </div>

            <div>
              <label className="text-[10px] uppercase font-bold text-gray-400 block mb-1">Nome Completo</label>
              <input required type="text" value={editProfileForm.full_name} onChange={e => setEditProfileForm({...editProfileForm, full_name: e.target.value})} className="w-full bg-[#1F1F1F] border border-[#2E2E2E] rounded-xl px-3 py-2 text-white" />
            </div>

            {userRole === 'ATLETA' && (
              <>
                <div>
                  <label className="text-[10px] uppercase font-bold text-gray-400 block mb-1">Provas / Disciplinas</label>
                  <input required type="text" value={editProfileForm.specialty} onChange={e => setEditProfileForm({...editProfileForm, specialty: e.target.value})} className="w-full bg-[#1F1F1F] border border-[#2E2E2E] rounded-xl px-3 py-2 text-white" />
                </div>
                <div>
                  <label className="text-[10px] uppercase font-bold text-gray-400 block mb-1">Grupo de Treino</label>
                  <select value={editProfileForm.training_group} onChange={e => setEditProfileForm({...editProfileForm, training_group: e.target.value})} className="w-full bg-[#1F1F1F] border border-[#2E2E2E] rounded-xl px-3 py-2 text-white cursor-pointer">
                    {TRAINING_GROUPS.filter(g => g !== 'Todos').map(g => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
              </>
            )}

            <div>
              <label className="text-[10px] uppercase font-bold text-gray-400 block mb-1">Descrição / Bio</label>
              <textarea rows={2} value={editProfileForm.bio} onChange={e => setEditProfileForm({...editProfileForm, bio: e.target.value})} className="w-full bg-[#1F1F1F] border border-[#2E2E2E] rounded-xl px-3 py-2 text-white" />
            </div>

            <div className="pt-2 border-t border-[#242424]">
              <button
                type="button"
                onClick={() => setShowPasswordSection(!showPasswordSection)}
                className="w-full flex items-center justify-between p-2.5 rounded-xl bg-[#1A1A1A] hover:bg-[#202020] border border-[#2A2A2A] text-left transition"
              >
                <span className="font-bold text-xs text-gray-300 flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 text-blue-400" /> Alterar Palavra-passe
                </span>
                {showPasswordSection ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
              </button>

              {showPasswordSection && (
                <div className="mt-2.5 p-3 rounded-xl bg-[#181818] border border-[#2E2E2E] space-y-2.5">
                  <div>
                    <label className="text-[10px] uppercase font-bold text-gray-400 block mb-1">Nova Palavra-passe</label>
                    <input 
                      type="password" 
                      placeholder="Mínimo 6 caracteres" 
                      value={newPassword} 
                      onChange={e => setNewPassword(e.target.value)} 
                      className="w-full bg-[#242424] border border-[#333333] rounded-lg px-3 py-1.5 text-white focus:outline-none focus:border-blue-500 text-xs" 
                    />
                  </div>
                  <div>
                    <label className="text-[10px] uppercase font-bold text-gray-400 block mb-1">Confirmar Palavra-passe</label>
                    <input 
                      type="password" 
                      placeholder="Repete a nova palavra-passe" 
                      value={confirmPassword} 
                      onChange={e => setConfirmPassword(e.target.value)} 
                      className="w-full bg-[#242424] border border-[#333333] rounded-lg px-3 py-1.5 text-white focus:outline-none focus:border-blue-500 text-xs" 
                    />
                  </div>
                  <button
                    type="button"
                    disabled={pwdLoading || !newPassword}
                    onClick={handleUpdatePasswordDirect}
                    className="w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold py-1.5 rounded-lg text-xs transition"
                  >
                    {pwdLoading ? 'A atualizar...' : 'Confirmar Nova Palavra-passe'}
                  </button>
                </div>
              )}
            </div>

            <button type="submit" disabled={uploading} className="w-full mt-2 bg-white text-black font-black py-2.5 rounded-xl uppercase tracking-wider flex items-center justify-center gap-2">
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Guardar Alterações'}
            </button>
          </form>
        </div>
      </div>
    )}

    {/* MODAL: CRIAR OU EDITAR TREINO */}
    {showTrainingModal && (
      <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="bg-[#141414] border border-[#2E2E2E] rounded-2xl p-5 w-full max-w-sm space-y-4 max-h-[90vh] overflow-y-auto">
          <div className="flex justify-between items-center">
            <h3 className="font-black text-sm uppercase">
              {editingTraining ? 'Editar Plano de Treino' : 'Novo Plano de Treino'}
            </h3>
            <button onClick={() => setShowTrainingModal(false)}><X className="w-4 h-4 text-gray-400" /></button>
          </div>

          <form onSubmit={handleSaveTraining} className="space-y-3 text-xs">
            <div>
              <label className="text-[10px] uppercase font-bold text-gray-400 block mb-1">Título do Treino</label>
              <input required type="text" placeholder="Ex: Velocidade Prolongada & Ritmo" value={newTrain.title} onChange={e => setNewTrain({...newTrain, title: e.target.value})} className="w-full bg-[#1F1F1F] border border-[#2E2E2E] rounded-xl px-3 py-2 text-white" />
            </div>

            <div>
              <label className="text-[10px] uppercase font-bold text-gray-400 block mb-1">Destinado ao Grupo</label>
              <select value={newTrain.target_group} onChange={e => setNewTrain({...newTrain, target_group: e.target.value})} className="w-full bg-[#1F1F1F] border border-[#2E2E2E] rounded-xl px-3 py-2 text-white cursor-pointer">
                {TRAINING_GROUPS.filter(g => g !== 'Todos').map(g => (
                  <option key={g} value={g}>{g}</option>
                ))}
                <option value="Geral / Todos">Geral / Todos os Grupos</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] uppercase font-bold text-gray-400 block mb-1">Horário (Opcional)</label>
                <input type="text" placeholder="Ex: Hoje — 18:30" value={newTrain.time_text} onChange={e => setNewTrain({...newTrain, time_text: e.target.value})} className="w-full bg-[#1F1F1F] border border-[#2E2E2E] rounded-xl px-3 py-2 text-white" />
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-gray-400 block mb-1">Local / Pista</label>
                <input required type="text" placeholder="Estádio Universitário" value={newTrain.location} onChange={e => setNewTrain({...newTrain, location: e.target.value})} className="w-full bg-[#1F1F1F] border border-[#2E2E2E] rounded-xl px-3 py-2 text-white" />
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#1A1A1A] border border-[#2E2E2E] space-y-2">
              <label className="text-[10px] uppercase font-bold text-gray-400 flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5 text-blue-400" /> Anexar Ficheiro PDF / Plano (Opcional)
              </label>
              {editingTraining?.file_url && (
                <p className="text-[10px] text-blue-300 truncate">
                  Ficheiro atual: {editingTraining.file_name || 'PDF'}
                </p>
              )}
              <input 
                type="file" 
                accept=".pdf,.doc,.docx,.png,.jpg"
                onChange={(e) => e.target.files?.[0] && setTrainingFile(e.target.files[0])}
                className="w-full text-[11px] text-gray-400 file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-[10px] file:font-bold file:bg-blue-600 file:text-white cursor-pointer"
              />
            </div>

            <div>
              <label className="text-[10px] uppercase font-bold text-gray-400 block mb-1">1. Aquecimento</label>
              <textarea rows={2} placeholder="Descreve o aquecimento..." value={newTrain.warmup} onChange={e => setNewTrain({...newTrain, warmup: e.target.value})} className="w-full bg-[#1F1F1F] border border-[#2E2E2E] rounded-xl px-3 py-2 text-white" />
            </div>
            <div>
              <label className="text-[10px] uppercase font-bold text-gray-400 block mb-1">2. Bloco Principal</label>
              <textarea rows={2} placeholder="Ex: 3x300m a 37.5 com 6min rec..." value={newTrain.main_block} onChange={e => setNewTrain({...newTrain, main_block: e.target.value})} className="w-full bg-[#1F1F1F] border border-[#2E2E2E] rounded-xl px-3 py-2 text-white" />
            </div>
            <div>
              <label className="text-[10px] uppercase font-bold text-gray-400 block mb-1">3. Volta à Calma</label>
              <textarea rows={2} placeholder="Alongamentos / trote..." value={newTrain.cooldown} onChange={e => setNewTrain({...newTrain, cooldown: e.target.value})} className="w-full bg-[#1F1F1F] border border-[#2E2E2E] rounded-xl px-3 py-2 text-white" />
            </div>

            <button type="submit" disabled={uploading} className="w-full mt-2 bg-white text-black font-black py-2.5 rounded-xl uppercase tracking-wider flex items-center justify-center gap-2">
              {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : editingTraining ? 'Guardar Alterações' : 'Publicar Treino'}
            </button>
          </form>
        </div>
      </div>
    )}

    {/* MODAL: ATLETA PEDE INSCRIÇÃO NA PROVA */}
    {requestModalComp && (
      <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="bg-[#141414] border border-[#2E2E2E] rounded-2xl p-5 w-full max-w-sm space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="font-black text-sm uppercase">Pedir Inscrição</h3>
            <button onClick={() => setRequestModalComp(null)}><X className="w-4 h-4 text-gray-400" /></button>
          </div>

          <div>
            <p className="text-xs font-bold text-white">{requestModalComp.title}</p>
            <p className="text-[10px] text-gray-400">{requestModalComp.date} • {requestModalComp.location}</p>
          </div>

          <form onSubmit={handleSubmitAthleteRequest} className="space-y-3 text-xs">
            <div>
              <label className="text-[10px] uppercase font-bold text-gray-400 block mb-1">
                Provas em que pretendes participar:
              </label>
              <input 
                required 
                type="text" 
                placeholder="Ex: 400m barreiras e 4x400m" 
                value={requestEventsText} 
                onChange={e => setRequestEventsText(e.target.value)} 
                className="w-full bg-[#1F1F1F] border border-[#2E2E2E] rounded-xl px-3 py-2 text-white focus:outline-none focus:border-blue-500" 
              />
            </div>

            <button type="submit" className="w-full bg-blue-600 hover:bg-blue-500 text-white font-black py-2.5 rounded-xl uppercase tracking-wider">
              Enviar Pedido de Inscrição
            </button>
          </form>
        </div>
      </div>
    )}

    {/* MODAL: TREINADOR/ADMIN INSCREVE ATLETA MANUALMENTE */}
    {manualAddComp && (
      <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="bg-[#141414] border border-[#2E2E2E] rounded-2xl p-5 w-full max-w-sm space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="font-black text-sm uppercase">Inscrever Atleta na Prova</h3>
            <button onClick={() => setManualAddComp(null)}><X className="w-4 h-4 text-gray-400" /></button>
          </div>

          <form onSubmit={handleManualAddAthlete} className="space-y-3 text-xs">
            <div>
              <label className="text-[10px] uppercase font-bold text-gray-400 block mb-1">Selecionar Atleta da AAC</label>
              <select 
                value={manualAthleteName} 
                onChange={e => setManualAthleteName(e.target.value)} 
                className="w-full bg-[#1F1F1F] border border-[#2E2E2E] rounded-xl px-3 py-2 text-white cursor-pointer"
              >
                {allProfiles.map(p => (
                  <option key={p.id} value={p.full_name}>{p.full_name} (@{p.username})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] uppercase font-bold text-gray-400 block mb-1">Disciplinas / Provas a Realizar</label>
              <input 
                required 
                type="text" 
                placeholder="Ex: 400m Barreiras, 400m Planos..." 
                value={manualAthleteEvents} 
                onChange={e => setManualAthleteEvents(e.target.value)} 
                className="w-full bg-[#1F1F1F] border border-[#2E2E2E] rounded-xl px-3 py-2 text-white" 
              />
            </div>

            <button type="submit" className="w-full bg-white text-black font-black py-2.5 rounded-xl uppercase tracking-wider">
              Confirmar Inscrição do Atleta
            </button>
          </form>
        </div>
      </div>
    )}

    {/* MODAL: EDITAR PROVAS DE UMA INSCRIÇÃO EXISTENTE */}
    {editingRegistration && (
      <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="bg-[#141414] border border-[#2E2E2E] rounded-2xl p-5 w-full max-w-sm space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="font-black text-sm uppercase">Editar Provas do Atleta</h3>
            <button onClick={() => setEditingRegistration(null)}><X className="w-4 h-4 text-gray-400" /></button>
          </div>

          <div>
            <p className="text-xs font-bold text-white">{editingRegistration.athlete_name}</p>
          </div>

          <form onSubmit={(e) => {
            e.preventDefault();
            handleUpdateRegistrationStatus(editingRegistration.id, 'ACEITE', editEventsInput);
          }} className="space-y-3 text-xs">
            <div>
              <label className="text-[10px] uppercase font-bold text-gray-400 block mb-1">Provas Confirmadas</label>
              <input 
                required 
                type="text" 
                value={editEventsInput} 
                onChange={e => setEditEventsInput(e.target.value)} 
                className="w-full bg-[#1F1F1F] border border-[#2E2E2E] rounded-xl px-3 py-2 text-white" 
              />
            </div>

            <button type="submit" className="w-full bg-blue-600 hover:bg-blue-500 text-white font-black py-2.5 rounded-xl uppercase tracking-wider">
              Guardar e Confirmar Inscrição
            </button>
          </form>
        </div>
      </div>
    )}

    {/* MODAL: CRIAR OU EDITAR COMPETIÇÃO */}
    {showCompModal && (
      <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="bg-[#141414] border border-[#2E2E2E] rounded-2xl p-5 w-full max-w-sm space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="font-black text-sm uppercase">{editingComp ? 'Editar Competição' : 'Criar Nova Competição'}</h3>
            <button onClick={() => setShowCompModal(false)}><X className="w-4 h-4 text-gray-400" /></button>
          </div>

          <form onSubmit={handleSaveCompetition} className="space-y-3 text-xs">
            <div>
              <label className="text-[10px] uppercase font-bold text-gray-400 block mb-1">Nome do Evento</label>
              <input required type="text" placeholder="Ex: Campeonato Regional de Coimbra" value={newComp.title} onChange={e => setNewComp({...newComp, title: e.target.value})} className="w-full bg-[#1F1F1F] border border-[#2E2E2E] rounded-xl px-3 py-2 text-white" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] uppercase font-bold text-gray-400 block mb-1">Data</label>
                <input required type="date" value={newComp.date} onChange={e => setNewComp({...newComp, date: e.target.value})} className="w-full bg-[#1F1F1F] border border-[#2E2E2E] rounded-xl px-3 py-2 text-white" />
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-gray-400 block mb-1">Horário (Opcional)</label>
                <input type="text" placeholder="Ex: 09:00 - 14:00" value={newComp.time_range} onChange={e => setNewComp({...newComp, time_range: e.target.value})} className="w-full bg-[#1F1F1F] border border-[#2E2E2E] rounded-xl px-3 py-2 text-white" />
              </div>
            </div>
            <div>
              <label className="text-[10px] uppercase font-bold text-gray-400 block mb-1">Local / Pista</label>
              <input required type="text" placeholder="Ex: Estádio Universitário" value={newComp.location} onChange={e => setNewComp({...newComp, location: e.target.value})} className="w-full bg-[#1F1F1F] border border-[#2E2E2E] rounded-xl px-3 py-2 text-white" />
            </div>
            <div>
              <label className="text-[10px] uppercase font-bold text-gray-400 block mb-1">Link FPA Competições / Regulamento (Opcional)</label>
              <input type="text" placeholder="https://fpacompeticoes.pt/..." value={newComp.fpa_url} onChange={e => setNewComp({...newComp, fpa_url: e.target.value})} className="w-full bg-[#1F1F1F] border border-[#2E2E2E] rounded-xl px-3 py-2 text-white" />
            </div>

            <button type="submit" className="w-full mt-2 bg-white text-black font-black py-2.5 rounded-xl uppercase tracking-wider">
              {editingComp ? 'Guardar Alterações' : 'Publicar Competição'}
            </button>
          </form>
        </div>
      </div>
    )}

    {/* MODAL: VER PERFIL DE OUTRO ATLETA */}
    {selectedAthleteModal && (
      <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="bg-[#141414] border border-[#2E2E2E] rounded-2xl p-5 w-full max-w-sm space-y-4 max-h-[85vh] overflow-y-auto relative">
          <button onClick={() => setSelectedAthleteModal(null)} className="absolute top-4 right-4">
            <X className="w-4 h-4 text-gray-400" />
          </button>

          <div className="text-center pt-2">
            <div className="w-16 h-16 rounded-full bg-[#242424] mx-auto border-2 border-white/20 flex items-center justify-center font-black text-xl overflow-hidden mb-2">
              {selectedAthleteModal.avatar_url ? (
                <img src={selectedAthleteModal.avatar_url} alt="" className="w-full h-full object-cover" />
              ) : (
                selectedAthleteModal.full_name.substring(0, 2).toUpperCase()
              )}
            </div>
            <h3 className="font-black text-base">{selectedAthleteModal.full_name}</h3>
            <p className="text-xs text-blue-400 font-bold">@{selectedAthleteModal.username} • {selectedAthleteModal.role}</p>
            <p className="text-[11px] text-gray-400 mt-0.5">{selectedAthleteModal.training_group} • {selectedAthleteModal.specialty}</p>
            <p className="text-xs text-gray-300 italic bg-[#1A1A1A] p-2.5 rounded-xl mt-2">
              "{selectedAthleteModal.bio || 'Atleta da Secção de Atletismo da AAC.'}"
            </p>
          </div>

          <div className="border-t border-[#242424] pt-3 space-y-2">
            <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Recordes Pessoais</h4>
            {pbs.filter(p => p.user_id === selectedAthleteModal.id).length === 0 ? (
              <p className="text-[11px] text-gray-500 italic">Sem PBs registados.</p>
            ) : (
              <div className="grid grid-cols-2 gap-1.5 text-xs">
                {pbs.filter(p => p.user_id === selectedAthleteModal.id).map(pb => (
                  <div key={pb.id} className="bg-[#1A1A1A] p-2 rounded-lg text-center">
                    <p className="text-[10px] text-gray-400 uppercase font-bold">{pb.event_name}</p>
                    <p className="font-mono font-black text-sm text-white">{pb.result}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-[#242424] pt-3 space-y-2">
            <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Publicações na Comunidade</h4>
            {posts.filter(p => p.user_id === selectedAthleteModal.id || p.author_name === selectedAthleteModal.full_name).length === 0 ? (
              <p className="text-[11px] text-gray-500 italic">Ainda não fez nenhuma publicação.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {posts.filter(p => p.user_id === selectedAthleteModal.id || p.author_name === selectedAthleteModal.full_name).map(post => (
                  <div key={post.id} className="bg-[#1A1A1A] p-2.5 rounded-xl space-y-1.5">
                    <p className="text-gray-200">{post.content}</p>
                    {post.media_url && (
                      <div className="rounded-lg overflow-hidden max-h-36">
                        {isVideoFile(post.media_url) ? (
                          <video src={post.media_url} controls className="w-full h-full object-cover" />
                        ) : (
                          <img src={post.media_url} alt="" className="w-full h-full object-cover" />
                        )}
                      </div>
                    )}
                    <span className="text-[9px] text-gray-500 block">{new Date(post.created_at).toLocaleDateString('pt-PT')}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    )}

    {/* MODAL: ADICIONAR PB */}
    {showAddPbModal && (
      <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="bg-[#141414] border border-[#2E2E2E] rounded-2xl p-5 w-full max-w-sm space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="font-black text-sm uppercase">Novo Recorde Pessoal</h3>
            <button onClick={() => setShowAddPbModal(false)}><X className="w-4 h-4 text-gray-400" /></button>
          </div>

          <form onSubmit={handleAddPB} className="space-y-3 text-xs">
            <div>
              <label className="text-[10px] uppercase font-bold text-gray-400 block mb-1">Disciplina / Prova</label>
              <input 
                required 
                type="text" 
                placeholder="Ex: 400m, 400mH, 200m, Comprimento..." 
                value={newPbForm.event_name} 
                onChange={e => setNewPbForm({...newPbForm, event_name: e.target.value})} 
                className="w-full bg-[#1F1F1F] border border-[#2E2E2E] rounded-xl px-3 py-2 text-white" 
              />
            </div>
            <div>
              <label className="text-[10px] uppercase font-bold text-gray-400 block mb-1">
                Marca / Tempo
              </label>
              <input 
                required 
                type="text" 
                placeholder="Ex: 51.12" 
                value={newPbForm.result} 
                onChange={e => setNewPbForm({...newPbForm, result: e.target.value.replace(',', '.')})} 
                className="w-full bg-[#1F1F1F] border border-[#2E2E2E] rounded-xl px-3 py-2 text-white font-mono" 
              />
              <p className="text-[9px] text-gray-500 mt-1">
                * Utiliza ponto (.) para separar centésimos (ex: 31.21, 51.12, 1:48.50).
              </p>
            </div>

            <button type="submit" className="w-full mt-2 bg-white text-black font-black py-2.5 rounded-xl uppercase tracking-wider">
              Guardar PB
            </button>
          </form>
        </div>
      </div>
    )}

    {/* 4. BARRA DE NAVEGAÇÃO MOBILE */}
    <nav className="md:hidden fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-[#121212]/95 backdrop-blur-md border-t border-[#242424] px-3 py-2 flex justify-around items-center z-30">
      {navItems.map(item => {
        const Icon = item.icon;
        const isActive = activeTab === item.id;
        return (
          <button 
            key={item.id}
            onClick={() => setActiveTab(item.id)} 
            className={`flex flex-col items-center gap-1 p-1.5 transition ${isActive ? 'text-blue-400' : 'text-gray-500 hover:text-gray-300'}`}
          >
            <Icon className="w-5 h-5" />
            <span className="text-[10px] font-bold">{item.label}</span>
          </button>
        );
      })}
    </nav>

  </div>
  );
}