import { Router } from 'express'

const router = Router()

router.get('/', (req, res) => { res.status(200).send();
  console.log('Rota para obter todos os tickets')
})

router.post('/', (req, res) => {
  console.log('Rota para criar um ticket')
})

router.get('/:id', (req, res) => {
  console.log('Rota para obter as infos do ticket')
})

router.put('/:id', (req, res) => {
  console.log('Rota para editar informações do ticket')
})

router.patch('/:id', (req, res) => {
  console.log('Rota para atualizar o ticket com ID:', req.params.id)
})

router.delete('/:id', (req, res) => {
  console.log('Rota para remover ticket')
})

export default router