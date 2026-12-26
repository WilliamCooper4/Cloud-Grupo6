import { databaseError } from '../../shared/logging.js';
import equipment from '../services/locais-equipamentos.js';
import { WorkerUnavailable } from '../../shared/internal.js';
import {Controlo, Local} from '../models/index.js'

const allowedRoles = ['ADM', 'MNT'];

export const AddControlo = async (req, res, next) => {
  try {
    let { nome, local, domain, controllerId } = req.body ?? {};
    const requestingUser = req.user;

    const isAdmin = requestingUser.accessAdmin;

    if (!allowedRoles.includes(isAdmin)) {
      return res.status(403).json({success: false, msg: "Unauthorized: You can't add controllers"});
    };

    const data = equipment.controller({ nome, local, domain, controllerId });
    const NC = await Controlo.create(data);

    return res.status(201).json({ success: true, msg: "Controller was registered successfully!", data: NC });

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

export const GetControloWithRelations = async (req, res, next) => {
  try {
    if (!allowedRoles.includes(req.user.accessAdmin)) return res.sendStatus(403);
    const { id } = req.params;
    const controller = await Controlo.findById(id).lean();
    if (!controller) return res.sendStatus(404);
    const [contadores, locais, controlos_filhos] = await Promise.all([
      equipment.withReadings({ id_controlo: id }),
      Local.find({ controllerId: id }).select('-controllerId -__v').lean(),
      Controlo.find({ controllerId: id }).select('-controllerId -__v').lean()
    ]);
    res.json({ success: true, data: [{ ...controller, contadores, locais, controlos_filhos }] });
  } catch (err) {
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

export const EditControlo = async (req, res, next) => {
  try {
    const { id } = req.params;
    const _id = id;
    const { nome, local, domain, controllerId } = req.body ?? {};
    const requestingUser = req.user;

    const isAdmin = requestingUser.accessAdmin;

    if (!allowedRoles.includes(isAdmin)) {
      return res.status(403).json({success: false, msg: "Unauthorized: You can't update controllers"});
    };

    if (!_id) return res.status(400).json({success: false, msg: "Id not found"});

    const controll = await Controlo.findById(_id);
    if (!controll) return res.status(404).json({success: false, msg: "User not found"});

    if(nome) controll.nome = nome;
    if(local) controll.local = local;
    if(domain) controll.domain = domain;
    if(controllerId) controll.controllerId = controllerId;

    await controll.save();
    return res.json({success: true, msg: "Controll updated successfully", data: controll.toObject()});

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

export const DeleteControler = async (req, res, next) => {
  try {
    const {id} = req.params;
    const requestingUser = req.user;

    const isAdmin = requestingUser.accessAdmin;

    if (!allowedRoles.includes(isAdmin)) {
      return res.status(403).json({success: false, msg: "Unauthorized: You can't delete controllers"});
    };

    if (!id) return res.status(400).json({success: false, msg: "Id not found"});

    const controll = await Controlo.findById(id);
    if (!controll) return res.status(404).json({success: false, msg: "Controller not found"});

    const local = await Local.findOne({controllerId: id});
    const OtherControll = await Controlo.findOne({controllerId: id});
    if (local) return res.status(403).json({success: false, msg: "Unauthorized: this controller has linked locals. Please disconect all the locals to these controllers to delete this controller."});
    if (OtherControll) return res.status(403).json({success: false, msg: "Unautorized: this controller has linked to other controllers. Please disconect all the controllers to this controller to delete this controller."});

    await equipment.removeCounters({ id_controlo: id });
    await controll.deleteOne();

    return res.status(200).json({success: true, msg: "Local and related data deleted successfully"});

  } catch(err) {
    databaseError(err);
    if (err instanceof WorkerUnavailable) return next(err);
    if (err.name === "CastError" && err.kind === "ObjectId")
      return res.status(400).json({success: false, msg: "Invalid ID"});
    return res.status(400).json({success: false, msg: err.message});
  };
};

export const GetAllControlos = async (req, res, next) => {
    try {
      const requestingUser = req.user;

      const isAdmin = requestingUser.accessAdmin;

      if (!isAdmin)
        return res.status(403).json({success: false, msg: "Unauthorized"});

      const matchStage = allowedRoles.includes(isAdmin)
        ? {} // ADM ou MNT vê tudo
        : { domain: isAdmin };

      const controloList = await Controlo.aggregate([
      { $match: matchStage },
      // ordenar: centrais (controllerId: null) primeiro
      { $addFields: { isCentral: { $eq: ['$controllerId', null] } } },
      { $sort: { isCentral: -1, controllerId: 1 } },
      // buscar locais ligados
      {
        $lookup: {
          from: 'locals',
          let: { ctrlId: { $toString: '$_id' } },
          pipeline: [
            { $match: { $expr: { $eq: ['$controllerId', '$$ctrlId'] } } },
            { $project: { nome: 1, local: 1, domain: 1, _id: 1 } }
          ],
          as: 'locais'
        }
      },
        { $project: { nome: 1, local: 1, domain: 1, controllerId: 1, locais: 1 } }
      ]);

      res.json({ success: true, data: controloList });

    } catch(err) {
    databaseError(err);
    if (err instanceof WorkerUnavailable) return next(err);
    return res.status(400).json({ success: false, msg: err.message });
    }
};
