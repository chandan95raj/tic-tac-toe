import { Route, Routes } from 'react-router-dom'
import Home from './pages/Home'
import JsonFormatter from './pages/JsonFormatter'
import TicTacToe from './pages/TicTacToe'
import Ludo from './pages/Ludo'
import ImageCompressor from './pages/ImageCompressor'

const App = () => {
  return (
    <>
      <Routes>
        <Route path="/" element={<TicTacToe />} />
        <Route path="/ludo" element={<Ludo />} />
        <Route path="/json" element={<JsonFormatter />} />
        <Route path="/tic-tac-toe" element={<TicTacToe />} />
        <Route path="/image-compressor" element={<ImageCompressor/>} />
      </Routes>
    </>
  )
}

export default App
