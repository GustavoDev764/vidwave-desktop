import React from 'react'
import { useSettings } from '@app/context/SettingsContext'
import { Key, FolderOpen, Check, Cpu } from 'lucide-react'
import { selectFolder } from '@app/services/dialog/dialog.ipc-renderer'

export function SettingsPage() {
  const {
    openaiApiKey,
    setOpenaiApiKey,
    mp3OutputPath,
    setMp3OutputPath,
    concurrentConversions,
    setConcurrentConversions,
    saveSettings,
  } = useSettings()

  const [saved, setSaved] = React.useState(false)

  const handleSave = async () => {
    await saveSettings()
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const selectMp3Folder = async () => {
    const folderPath = await selectFolder()
    if (folderPath) setMp3OutputPath(folderPath)
  }

  return (
    <div className="max-w-2xl mx-auto p-8">
      <h2 className="text-xl font-semibold mb-6 text-white">Configurações</h2>

      {/* Integrações de IA */}
      <section className="mb-8">
        <h3 className="text-sm font-medium text-[#a1a1aa] uppercase tracking-wider mb-4 flex items-center gap-2">
          <Key size={16} />
          Integrações de IA
        </h3>
        <div className="space-y-6 bg-[#16161d] rounded-xl p-5 border border-white/5">
          <div>
            <label className="block text-sm font-medium text-white mb-2">
              OpenAI – Whisper (transcrição de áudio para legendas)
            </label>
            <input
              type="password"
              value={openaiApiKey}
              onChange={(e) => setOpenaiApiKey(e.target.value)}
              placeholder="sk-..."
              className="w-full py-2.5 px-4 rounded-lg border border-white/20 bg-black/30 text-white placeholder:text-[#71717a] focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
            />
          </div>
        </div>
      </section>

      {/* Conversão simultânea */}
      <section className="mb-8">
        <h3 className="text-sm font-medium text-[#a1a1aa] uppercase tracking-wider mb-4 flex items-center gap-2">
          <Cpu size={16} />
          Conversão MP3
        </h3>
        <div className="bg-[#16161d] rounded-xl p-5 border border-white/5">
          <label className="block text-sm font-medium text-white mb-2">
            Vídeos convertidos ao mesmo tempo
          </label>
          <select
            value={concurrentConversions}
            onChange={(e) => setConcurrentConversions(Number(e.target.value))}
            className="w-full py-2.5 pl-4 pr-10 rounded-lg border border-white/20 bg-[#1e1e24] text-[#e4e4e7] focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 cursor-pointer hover:border-white/30 transition-colors appearance-none bg-no-repeat bg-[length:12px] bg-[right_0.75rem_center]"
            style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12' fill='none' stroke='%23a1a1aa' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m3 4.5 3 3 3-3'/%3E%3C/svg%3E")` }}
          >
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? 'vídeo' : 'vídeos'} ao mesmo tempo
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Pasta MP3 */}
      <section className="mb-8">
        <h3 className="text-sm font-medium text-[#a1a1aa] uppercase tracking-wider mb-4 flex items-center gap-2">
          <FolderOpen size={16} />
          Pasta de saída MP3
        </h3>
        <div className="flex gap-2 bg-[#16161d] rounded-xl p-5 border border-white/5">
          <input
            type="text"
            value={mp3OutputPath}
            onChange={(e) => setMp3OutputPath(e.target.value)}
            placeholder="Documents/VidWave/mp3 (padrão)"
            className="flex-1 py-2.5 px-4 rounded-lg border border-white/20 bg-black/30 text-white placeholder:text-[#71717a]"
          />
          <button
            type="button"
            onClick={selectMp3Folder}
            className="px-4 py-2.5 rounded-lg border border-dashed border-white/30 text-white/80 hover:border-indigo-500 hover:text-indigo-400 transition-colors text-sm"
          >
            Escolher pasta
          </button>
        </div>
      </section>

      <button
        type="button"
        onClick={handleSave}
        className="flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white font-medium transition-colors"
      >
        {saved ? <Check size={18} /> : null}
        {saved ? 'Salvo!' : 'Salvar configurações'}
      </button>
    </div>
  )
}
