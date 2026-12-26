import { runTask, WorkerUnavailable } from '../services/client.js';
import { Leitura, Counter } from "../models/db.config.js";

const allowedRoles = ['ADM', 'MNT'];

export const AddLeitura = async (req, res, next) => {
  try {
    const { leitura, id_contador } = req.body ?? {};
    const requestingUser = req.user;

    const isAdmin = requestingUser.accessAdmin;

    if (!allowedRoles.includes(isAdmin))
      return res.status(403).json({success: false, msg: "Unauthorized: You can't add controllers"});

    const result = await runTask('leituras-consumo', 'reading', { leitura, id_contador });
    if (result.error) return res.status(400).json({ success: false, msg: result.error });

    const counter = await Counter.findById(id_contador);
    if (!counter) return res.status(404).json({success: false, msg: "Counter not found"});

    const NL = await Leitura.create(result.data)

    return res.status(201).json({success: true, msg: "Leitura added", data: NL})

  } catch(err) {
    if (err instanceof WorkerUnavailable) return next(err);
    if (err.name === "ValidationError") {
      const errorMessages = Object.values(err.errors).map(e => e.message);
      res.status(400).json({ success: false, msg: errorMessages });
    } else {
      res.status(500).json({success: false, msg: err.message })
    };
  };
};

export const DeleteLeitura = async (req, res, next) => {
  try {
    const { id } = req.params;
    const _id = id;
    const requestingUser = req.user;

    const isAdmin = requestingUser.accessAdmin;

    if (!allowedRoles.includes(isAdmin))
      return res.status(403).json({success: false, msg: "Unauthorized: You can't add controllers"});

    if (!_id) return res.status(400).json({success: false, msg: "Id not found"});

    const lec = await Leitura.findByIdAndDelete(_id);
    if (!lec) return res.status(404).json({success: false, msg: "Leitura not found"});
    res.status(200).json({success: true, msg: "Deleted"})

  } catch(err) {
    if (err.name === "CastError" && err.kind === "ObjectId") {
      return res.status(400).json({success: false, msg: "Invalid ID"});
    } else {
      res.status(500).json({success: false, msg: err.message })
    };
  };
};
