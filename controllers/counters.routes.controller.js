import { runTask, WorkerUnavailable } from '../services/client.js';
import { Counter, Leitura } from "../models/db.config.js";
const allowedRoles = ['ADM', 'MNT'];

export const AddCounter = async (req, res, next) => {
  try {
    const { tipo, id_local, id_controlo } = req.body ?? {};
    const requestingUser = req.user;

    const isAdmin = requestingUser.accessAdmin;

    if (!allowedRoles.includes(isAdmin))
      return res.status(403).json({success: false, msg: "Unauthorized: You can't add controllers"});


    const result = await runTask('locais-equipamentos', 'counter', { tipo, id_local, id_controlo });
    if (result.error) return res.status(400).json({ success: false, msg: result.error });
    const submit = await Counter.create(result.data);
    return res.status(201).json({ success: true, msg: "Counter added successfully", data: submit });

  } catch(err) {
    if (err instanceof WorkerUnavailable) return next(err);
    if (err.name === "ValidationError") {
      const errorMessages = Object.values(err.errors).map(e => e.message);
      res.status(400).json({ success: false, msg: errorMessages });
    } else {
      res.status(500).json({success: false, msg: err.message })
    }
  };
};

export const EditCounter = async (req, res, next) => {
  try {
    const { tipo, id_local, id_controlo } = req.body ?? {};
    const requestingUser = req.user;
    
    const { id } = req.params;
    const _id = id;

    const isAdmin = requestingUser.accessAdmin;

    if (!allowedRoles.includes(isAdmin))
      return res.status(403).json({success: false, msg: "Unauthorized: You can't add controllers"});

    if (!_id) return res.status(400).json({success: false, msg: "Id not found"});

    const counter = await Counter.findById(_id);
    if (!counter) return res.status(404).json({success: false, msg: "Counter not found"});

    const result = await runTask('locais-equipamentos', 'counter', { tipo, id_local, id_controlo, editing: true });
    if (result.error) return res.status(400).json({ success: false, msg: result.error });
    counter.set(result.data);
    const submit = await counter.save();
    return res.json({success: true, msg: "counter updated successfully", data: submit});

  } catch(err) {
    if (err instanceof WorkerUnavailable) return next(err);
    if (err.name === "ValidationError") {
      const errorMessages = Object.values(err.errors).map(e => e.message);
      res.status(400).json({ success: false, msg: errorMessages });
    }
    if (err.name === "CastError" && err.kind === "ObjectId") {
      return res.status(400).json({success: false, msg: "Invalid ID"});
    } else {
      res.status(500).json({success: false, msg: err.message })
    };
  };
};

export const DeleteCounter = async (req, res, next) => {
  try {
    const { id } = req.params;
    const _id = id;
    const requestingUser = req.user;

    const isAdmin = requestingUser.accessAdmin;

    if (!allowedRoles.includes(isAdmin))
      return res.status(403).json({success: false, msg: "Unauthorized: You can't add controllers"});

    if (!_id) return res.status(400).json({success: false, msg: "Id not found"});

    const counter = await Counter.findById(_id);
    if (!counter) 
      return res.status(404).json({success: false, msg: "Counter not found"});

    await Leitura.deleteMany({ id_local: _id });

    await counter.deleteOne({_id});

    res.status(200).json({success: true, msg: "Deleted"})

  } catch(err) {
    if (err.name === "CastError" && err.kind === "ObjectId") {
      return res.status(400).json({success: false, msg: "Invalid ID"});
    } else {
      res.status(400).json({success: false, msg: err.message })
    };
  };
};

