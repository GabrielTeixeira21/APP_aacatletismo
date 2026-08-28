import React, { useState } from 'react';
import { supabase } from './lib/supabase';
import { Lock, User, Loader2, AtSign, Trophy, Layers, KeyRound } from 'lucide-react';

interface AuthProps {
  onSuccess: () => void;
}

type AccountType = 'ATLETA' | 'TREINADOR' | 'PRESIDENTE' | 'ADMIN';

const TRAINING_GROUPS = [
  'Velocidade / Barreiras',
  'Meio-Fundo / Fundo',
  'Saltos',
  'Lançamentos',
  'Geral / Outro'
];

const ROLE_PASSCODES: Record<Exclude<AccountType, 'ATLETA'>, string> = {
  TREINADOR: 'AAC_treinador',
  PRESIDENTE: 'AAC_presidente',
  ADMIN: 'adminAAC_1'
};

export default function Auth({ onSuccess }: AuthProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [accountType, setAccountType] = useState<AccountType>('ATLETA');
  
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [trainingGroup, setTrainingGroup] = useState(TRAINING_GROUPS[0]);
  const [roleCode, setRoleCode] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const formatAuthEmail = (u: string) => `${u.trim().toLowerCase().replace(/\s+/g, '')}@aac.app`;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    const cleanUsername = username.trim().toLowerCase().replace(/\s+/g, '');
    const internalEmail = formatAuthEmail(cleanUsername);

    if (cleanUsername.length < 3) {
      setErrorMsg('O username tem de ter pelo menos 3 caracteres.');
      setLoading(false);
      return;
    }

    if (!isLogin && accountType !== 'ATLETA') {
      const expectedCode = ROLE_PASSCODES[accountType];
      if (roleCode.trim() !== expectedCode) {
        setErrorMsg(`Código de autorização inválido para o cargo de ${accountType}.`);
        setLoading(false);
        return;
      }
    }

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({
          email: internalEmail,
          password,
        });
        if (error) {
          if (error.message.includes('Invalid login credentials')) {
            throw new Error('Username ou palavra-passe incorretos.');
          }
          throw error;
        }
      } else {
        const { error } = await supabase.auth.signUp({
          email: internalEmail,
          password,
          options: {
            data: {
              username: cleanUsername,
              full_name: fullName.trim(),
              role: accountType,
              specialty: accountType === 'ATLETA' ? (specialty.trim() || 'Geral') : accountType,
              training_group: accountType === 'ATLETA' ? trainingGroup : 'Equipa Técnica / Direção',
            },
          },
        });
        if (error) {
          if (error.message.includes('User already registered')) {
            throw new Error('Este username já está a ser utilizado.');
          }
          throw error;
        }
      }
      onSuccess();
    } catch (err: any) {
      setErrorMsg(err.message || 'Ocorreu um erro na autenticação.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen w-full bg-[#0B0B0B] text-white flex flex-col justify-center items-center px-4 py-8 md:py-16">
      
      {/* Contentor Responsivo Centralizado */}
      <div className="w-full max-w-md md:max-w-lg space-y-6">
        
        {/* Logótipo Oficial da Secção */}
        <div className="text-center">
          <div className="w-28 h-28 md:w-36 md:h-36 mx-auto mb-3 flex items-center justify-center">
            <img 
              src="/aac-logo.png" 
              alt="AAC Atletismo Logo" 
              className="w-full h-full object-contain filter drop-shadow-[0_4px_20px_rgba(255,255,255,0.08)]"
            />
          </div>
          <h1 className="text-2xl md:text-3xl font-black tracking-tight">SECÇÃO DE ATLETISMO</h1>
          <p className="text-xs md:text-sm text-gray-400 mt-1 uppercase tracking-wider">
            Plataforma de Gestão e Performance
          </p>
        </div>

        {/* Cartão de Autenticação */}
        <div className="bg-[#141414] border border-[#242424] rounded-3xl p-6 md:p-8 shadow-2xl">
          
          <div className="flex border-b border-[#242424] pb-3 mb-6">
            <button
              type="button"
              onClick={() => { setIsLogin(true); setErrorMsg(null); }}
              className={`flex-1 text-center font-bold text-xs md:text-sm uppercase tracking-wider pb-2 border-b-2 transition ${
                isLogin ? 'border-white text-white' : 'border-transparent text-gray-500 hover:text-gray-300'
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => { setIsLogin(false); setErrorMsg(null); }}
              className={`flex-1 text-center font-bold text-xs md:text-sm uppercase tracking-wider pb-2 border-b-2 transition ${
                !isLogin ? 'border-white text-white' : 'border-transparent text-gray-500 hover:text-gray-300'
              }`}
            >
              Criar Conta
            </button>
          </div>

          {errorMsg && (
            <div className="mb-5 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs text-center font-medium">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <>
                <div>
                  <label className="text-[10px] md:text-xs font-bold uppercase tracking-wider text-gray-400 block mb-1.5">
                    Tipo de Conta / Função
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(['ATLETA', 'TREINADOR', 'PRESIDENTE', 'ADMIN'] as AccountType[]).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => { setAccountType(t); setErrorMsg(null); }}
                        className={`text-xs font-bold py-2.5 rounded-xl border transition ${
                          accountType === t 
                            ? 'bg-blue-600 border-blue-500 text-white shadow-md shadow-blue-600/30' 
                            : 'bg-[#1F1F1F] border-[#2E2E2E] text-gray-400 hover:text-white hover:bg-[#282828]'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[10px] md:text-xs font-bold uppercase tracking-wider text-gray-400 block mb-1">
                    Nome Completo
                  </label>
                  <div className="relative flex items-center">
                    <User className="w-4 h-4 text-gray-500 absolute left-3.5" />
                    <input
                      type="text"
                      required
                      placeholder="Primeiro e Último Nome"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full bg-[#1F1F1F] border border-[#2E2E2E] rounded-xl px-3.5 py-2.5 pl-10 text-xs md:text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition"
                    />
                  </div>
                </div>

                {accountType === 'ATLETA' && (
                  <>
                    <div>
                      <label className="text-[10px] md:text-xs font-bold uppercase tracking-wider text-gray-400 block mb-1">
                        Provas / Disciplinas
                      </label>
                      <div className="relative flex items-center">
                        <Trophy className="w-4 h-4 text-gray-500 absolute left-3.5" />
                        <input
                          type="text"
                          required
                          placeholder="Ex: 100m, 200m, Comprimento, 800m..."
                          value={specialty}
                          onChange={(e) => setSpecialty(e.target.value)}
                          className="w-full bg-[#1F1F1F] border border-[#2E2E2E] rounded-xl px-3.5 py-2.5 pl-10 text-xs md:text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] md:text-xs font-bold uppercase tracking-wider text-gray-400 block mb-1">
                        Grupo de Treino
                      </label>
                      <div className="relative flex items-center">
                        <Layers className="w-4 h-4 text-gray-500 absolute left-3.5" />
                        <select
                          value={trainingGroup}
                          onChange={(e) => setTrainingGroup(e.target.value)}
                          className="w-full bg-[#1F1F1F] border border-[#2E2E2E] rounded-xl px-3.5 py-2.5 pl-10 text-xs md:text-sm text-white focus:outline-none focus:border-blue-500 cursor-pointer transition"
                        >
                          {TRAINING_GROUPS.map((g) => (
                            <option key={g} value={g} className="bg-[#1F1F1F] text-white">
                              {g}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </>
                )}

                {accountType !== 'ATLETA' && (
                  <div className="p-3.5 bg-blue-950/30 border border-blue-800/40 rounded-xl space-y-1.5">
                    <label className="text-[10px] md:text-xs font-bold uppercase tracking-wider text-blue-300 flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-blue-400" />
                      Código de Autorização ({accountType})
                    </label>
                    <input
                      type="password"
                      required
                      placeholder="Introduz a chave de acesso do clube..."
                      value={roleCode}
                      onChange={(e) => setRoleCode(e.target.value)}
                      className="w-full bg-[#1F1F1F] border border-[#2E2E2E] rounded-lg px-3 py-2 text-xs md:text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-400 transition"
                    />
                    <p className="text-[9px] text-gray-400">
                      Apenas membros autorizados da Secção de Atletismo têm acesso a este código.
                    </p>
                  </div>
                )}
              </>
            )}

            <div>
              <label className="text-[10px] md:text-xs font-bold uppercase tracking-wider text-gray-400 block mb-1">
                Nome de Utilizador (Username)
              </label>
              <div className="relative flex items-center">
                <AtSign className="w-4 h-4 text-gray-500 absolute left-3.5" />
                <input
                  type="text"
                  required
                  placeholder="ex: atleta_aac"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoCapitalize="none"
                  className="w-full bg-[#1F1F1F] border border-[#2E2E2E] rounded-xl px-3.5 py-2.5 pl-10 text-xs md:text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition"
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] md:text-xs font-bold uppercase tracking-wider text-gray-400 block mb-1">
                Palavra-passe
              </label>
              <div className="relative flex items-center">
                <Lock className="w-4 h-4 text-gray-500 absolute left-3.5" />
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-[#1F1F1F] border border-[#2E2E2E] rounded-xl px-3.5 py-2.5 pl-10 text-xs md:text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-4 bg-white text-black font-black text-xs md:text-sm py-3 md:py-3.5 rounded-xl hover:bg-gray-200 transition uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-white/10"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isLogin ? (
                'Entrar na App'
              ) : (
                `Criar Conta como ${accountType}`
              )}
            </button>
          </form>
        </div>

      </div>

    </div>
  );
}