import { databaseError } from '../../shared/logging.js';
import equipment from '../services/locais-equipamentos.js';
import { WorkerUnavailable } from '../../shared/internal.js';
import {Local} from '../models/index.js';

const allowedRoles = ['ADM', 'MNT'];

export const AddLocal = async (req, res, next) => {
  try {
    const { nome, local, domain, userId, controllerId } = req.body ?? {};
    const requestingUser = req.user;

    const isAdmin = requestingUser.accessAdmin;

    if (!allowedRoles.includes(isAdmin)) {
      return res.status(403).json({success: false, msg: "Unauthorized: You can't add controllers"});
    };

    const loc = await Local.create(equipment.location({ nome, local, domain, userId, controllerId }));

    return res.status(201).json({ success: true, msg: "Controller was registered successfully!", creat: loc});

  } catch(err) {
    databaseError(err);
    if (err instanceof WorkerUnavailable) return next(err);
    if (err.name === "ValidationError") {
      return res.status(400).json({success: false, msg: Object.values(err.errors).map(e => e.message)});
    }
    if (err.name === "CastError" && err.kind === "ObjectId") {
      return res.status(400).json({success: false, msg: "Invalid ID"});
    }
    return res.status(400).json({success: false, msg: err.message});
  };
};

export const EditLocal = async (req, res, next) => {
  try {
    const { nome, local, domain, userId, controllerId } = req.body;
    const requestingUser = req.user;

    const isAdmin = requestingUser.accessAdmin;

    const { id } = req.params;
    const _id = id;

    const localF = await Local.findById(_id);
    if (!localF) return res.status(404).json({success: false, msg: "Local not found"});

    const isOwnProfile = requestingUser.sub.toString() === localF.userId;

    if (!allowedRoles.includes(isAdmin) && !isOwnProfile) {
      return res.status(403).json({success: false, msg: "Unauthorized: You can't update local"});
    };

    if (!_id) return res.status(400).json({success: false, msg: "Id not found"});

    if(nome) localF.nome = nome;

    if(local) localF.local = local;

    if (isAdmin === 'ADM') {
      if(domain) localF.domain = domain;
      if(userId) localF.userId = userId;
      if(controllerId) localF.controllerId = controllerId;
    }

    await localF.save();
    return res.json({success: true, msg: "Local updated successfully", data: localF.toObject()});

  } catch(err) {
    databaseError(err);
    if (err instanceof WorkerUnavailable) return next(err);
    if (err.name === "ValidationError") {
      return res.status(400).json({success: false, msg: Object.values(err.errors).map(e => e.message)});
    }
    if (err.name === "CastError" && err.kind === "ObjectId") {
      return res.status(400).json({success: false, msg: "Invalid ID"});
    }
    return res.status(400).json({success: false, msg: err.message});
  };
};

export const GetLocalById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const local = await Local.findById(id).lean();
    if (!local) return res.status(404).json({ success: false, msg: 'Local not found' });
    if (!equipment.canReadLocation(req.user, local))
      return res.status(403).json({ success: false, msg: 'Unauthorized' });
    const { month, year } = req.query;
    const contadores = await equipment.withReadings({ id_local: id }, { monthly: true, month, year });
    const { nome, domain } = local;
    res.json({ success: true, data: { nome, local: local.local, domain, contadores } });
  } catch(err) {
    databaseError(err);
    if (err instanceof WorkerUnavailable) return next(err);
    if (err.name === "CastError" && err.kind === "ObjectId")
      return res.status(400).json({success: false, msg: "Invalid ID"});
    return res.status(400).json({success: false, msg: err.message});
  }
};

export const GetyourLocals = async (req, res, next) => {
  try {
    const { manuntencao: manutencaoBody } = req.body || {};
    const { manuntencao: manutencaoQuery } = req.query || {};
    const manutencao = manutencaoBody || (manutencaoQuery === 'true' || manutencaoQuery === true);
    const requestingUser = req.user;

    const _id = requestingUser.sub;
    const type = requestingUser.accessAdmin;
    let resp

    const page = req.body?.page ?? req.query?.page ?? 1;
    const limit = 50;
    const skip = (page - 1) * limit;

    if (manutencao === true && type) {
      if (allowedRoles.includes(type)) {
        resp = await Local.aggregate([
          { $match: { } },
          { $skip: skip },
          { $limit: limit},
          { $project: { __v: 0 }}
        ]);
      } else {
        resp = await Local.aggregate([
          { $match: { domain: type } },
          { $skip: skip },
          { $limit: limit},
          { $project: { __v: 0  }}
        ]);
      }
    }else {
      resp = await Local.aggregate([
        { $match: { userId: _id } },
        { $skip: skip },
        { $limit: limit},
        { $project: { userId: 0, __v: 0  }}
      ]);
    };
    return res.status(200).json({success:true, data:resp})
  } catch(err) {
    databaseError(err);
    if (err instanceof WorkerUnavailable) return next(err);
    if (err.name === "ValidationError") {
      return res.status(400).json({success: false, msg: Object.values(err.errors).map(e => e.message)});
    }
    if (err.name === "CastError" && err.kind === "ObjectId") {
      return res.status(400).json({success: false, msg: "Invalid ID"});
    }
    return res.status(400).json({success: false, msg: err.message});
  };
};

export const DeleteLocals = async (req, res, next) => {
  try {
    const requestingUser = req.user;

    const isAdmin = requestingUser.accessAdmin;

    const { id } = req.params;
    const _id = id;

    if (!_id) return res.status(400).json({success: false, msg: "Id not found"});

    const localF = await Local.findById(_id);
    if (!localF) return res.status(404).json({success: false, msg: "Local not found"});

    if (!allowedRoles.includes(isAdmin)) {
      return res.status(403).json({success: false, msg: "Unauthorized: You can't delete this local"});
    };

    await equipment.removeCounters({ id_local: _id });
    await localF.deleteOne();

    return res.status(200).json({success: true, msg: "Local and related data deleted successfully"});
  } catch(err) {
    databaseError(err);
    if (err instanceof WorkerUnavailable) return next(err);
    if (err.name === "CastError" && err.kind === "ObjectId")
      return res.status(400).json({success: false, msg: "Invalid ID"});
    return res.status(400).json({success: false, msg: err.message});
  };
};
