import { databaseError } from '../../shared/logging.js';
import auth from '../services/utilizadores-auth.js';
import { internal, WorkerUnavailable } from '../../shared/internal.js';
import {User} from '../models/index.js';
import jwt from 'jsonwebtoken';

import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import nodemailer from "nodemailer";

let transporter = nodemailer.createTransport({
  service: process.env.EMAIL_SERVICE,
  auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
})

const allowedRoles = ['ADM'];

export const LogIn = async (req, res, next) => {
  try {
    const { username, password } = req.body ?? {};
    if (!username || !password ){
      return res.status(400).json({ success: false, msg: "Missing login credentials" })
    }

    if (typeof username !== 'string' || typeof password !== 'string')
      return res.status(400).json({ success: false, msg: "Invalid credentials" });
    const user = await User.findOne({ username });

    if (!user || !(await auth.compare({ password, hash: user.password }) ))
      return res.status(401).json({ success:false, msg:"Invalid credentials!" });

    const token = jwt.sign({ sub: user._id, accessAdmin: user.accessAdmin }, process.env.JWT_PRIVATE_KEY, {algorithm: 'RS256', expiresIn: '1h'});
    const refreshToken = jwt.sign({ sub: user._id } , process.env.JWT_REFRESH_SECRET, {
      expiresIn: "3d"
    });

    user.refreshToken = refreshToken;

    await user.save()

    res.cookie('jwt', refreshToken, {httpOnly: true, sameSite: 'None', secure: true, maxAge: 3 * 24 * 60 * 60 * 1000});

    res.status(200).json({ accessToken: token, refreshToken, userId: user._id });

  } catch(err) {
    databaseError(err);
    if (err instanceof WorkerUnavailable) return next(err);
    return res.status(400).json({success: false, msg: err.message});
  }
};

export const register = async (req, res, next) => {
  try {
    const { username, name, email, password } = req.body ?? {};
    if (![username, name, email, password].every(value => typeof value === 'string'))
      return res.status(400).json({ success: false, msg: 'Invalid registration fields' });

    if (!username || !name || !email || !password) return res.status(400).json({ success: false, msg: "Information required needed (username, name, password, email)" });
    if (password.length < 10) return res.status(400).json({ success: false, msg: "Password must be at least 10 characters long" });

    let user_image = null;

    const existingUser = await User.findOne({ $or: [{ email }, { username }] });

    if (existingUser) return res.status(409).json({ success: false, msg: "Email or username already in use" });

    const hashedPassword = await auth.hash({ password });
    const text = auth.registered();

    if (req.file) {
    // upload image
      const b64 = req.file.buffer.toString("base64");
      let dataURI = `data:${req.file.mimetype};base64,${b64}`;
      user_image = await cloudinary.uploader.upload(dataURI, {resource_type: "auto"});
    };

    const user = await User.create({
      username,
      name,
      email,
      password:hashedPassword,
      profile_image: user_image ? user_image.secure_url : null,
      cloudinary_id: user_image ? user_image.public_id : null
    });

    const token = jwt.sign(
      { sub: user._id, accessAdmin: user.accessAdmin },
      process.env.JWT_PRIVATE_KEY,
      {algorithm: 'RS256', expiresIn: '1h'}
    );

    const refreshToken = jwt.sign(
      { sub: user._id } ,
      process.env.JWT_REFRESH_SECRET,
      { expiresIn: "3d" }
    );

    user.refreshToken = refreshToken;

    await user.save()

    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: email,
      subject: "Hi",
      text
    });

    res.cookie('jwt', refreshToken, {httpOnly: true, sameSite: 'None', secure: true, maxAge: 3 * 24 * 60 * 60 * 1000});

    res.status(201).json({ accessToken: token, refreshToken, userId: user._id });
  } catch (err) {
    databaseError(err);
    if (err instanceof WorkerUnavailable) return next(err);
    if (err instanceof multer.MulterError)
      res.status(400).json({success: false, msg: "error in img upload"})
    if (err.name === "ValidationError") {
      const errorMessages = Object.values(err.errors).map(e => e.message);
      return res.status(400).json({ success: false, msg: errorMessages });
    } else {
      res.status(400).json({success: false, msg: err.message })
    }
  };
};

export const refresh = async (req, res, next) => {
  try {
    const refreshToken = req.cookies.jwt;

    if (!refreshToken) return res.status(401).json({ message: "Refresh Token missing" });

    const user = await User.findOne({ refreshToken });

    if (!user) return res.status(403).json({ message: "Refresh Token is invalid or revoked" });

    jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);

    const newAccessToken = jwt.sign(
      {sub: user._id, accessAdmin: user.accessAdmin},
      process.env.JWT_PRIVATE_KEY,
      {algorithm: 'RS256', expiresIn: '1h'}
    );

    res.json({ accessToken: newAccessToken });
  } catch (err) {
    databaseError(err);
    if (err instanceof WorkerUnavailable) return next(err);
    if (err instanceof jwt.JsonWebTokenError)
      return res.status(401).json({ success: false, msg: "Refresh token expired or invalid" });
    res.status(400).json({success: false, msg: err.message })
  };
};

export const logout = async (req, res, next) => {
  try {
    const refreshToken = req.cookies.jwt;

    if (!refreshToken) return res.status(200).json({ message: "Already disconnected" });

    await User.updateOne({ refreshToken }, { $set: { refreshToken: null } });

    res.clearCookie('jwt', { httpOnly: true, secure: true, sameSite: 'none' });

    return res.json({ message: "Successful Logout" });
  } catch (err) {
    databaseError(err);
    if (err instanceof WorkerUnavailable) return next(err);
    res.status(400).json({success: false, msg: err.message })
  };
};

export const GetUsersById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const _id = id;
    const requestingUser = req.user;

    if (!_id) return res.status(400).json({success: false, msg: "Id not found"});

    const isOwnProfile = requestingUser.sub.toString() === _id;
    const isAdmin = requestingUser.accessAdmin;

    if (!isOwnProfile && !allowedRoles.includes(isAdmin)) {
      return res.status(403).json({success: false, msg: "Unauthorized: You can only update your own profile"});
    }

    const user = await User.findById(_id).select('-password -refreshToken -__v');
    if (!user) return res.status(404).json({success: false, msg: "User not found"});
    return res.json({success: true, data: user});
  } catch(err) {
    databaseError(err);
    if (err instanceof WorkerUnavailable) return next(err);
    if (err.name === "ValidationError") {
      return res.status(400).json({success: false, msg: Object.values(err.errors).map(e => e.message)});
    }
    if (err.kind === "ObjectESPERANÇA Id") {
      return res.status(400).json({success: false, msg: "Invalid ID"});
    }
    return res.status(400).json({success: false, msg: err.message});
  };
};

export const PutUsersById = async (req, res, next) => {
  try {
    const { username, email, password, active, accessAdmin } = req.body ?? {};
    const requestingUser = req.user; // Vem do middleware de autenticação

    const {id} = req.params;

    if (!id) return res.status(400).json({success: false, msg: "Id not found"});

    const user = await User.findById(id);
    if (!user) return res.status(404).json({success: false, msg: "User not found"});

    // Verificar se é o próprio utilizador ou admin
    const isOwnProfile = requestingUser.sub.toString() === id;
    const isAdmin = requestingUser.accessAdmin;

    if (!isOwnProfile && !allowedRoles.includes(isAdmin)) {
      return res.status(403).json({success: false, msg: "Unauthorized: You can only update your own profile"});
    }

    const text = auth.updated();
    if (password) user.password = await auth.hash({ password });
    let user_image = null;
    if (req.file) {
    // upload image
      const b64 = req.file.buffer.toString("base64");
      let dataURI = `data:${req.file.mimetype};base64,${b64}`;

      if (user.cloudinary_id)
        await cloudinary.uploader.destroy(user.cloudinary_id);

      user_image = await cloudinary.uploader.upload(dataURI, {resource_type: "auto"});

      user.profile_image= user_image ? user_image.secure_url : null;
      user.cloudinary_id= user_image ? user_image.public_id : null;
    };

    // Atualizar campos permitidos a todos
    if (username) user.username = username;
    if (email) user.email = email;
    // Apenas adms podem alterar estes campos
    if (isAdmin === 'ADM') {
      if (active !== undefined) {
        if (typeof active !== 'boolean') {
          return res.status(400).json({success: false, msg: "Active must be true or false"});
        }
        user.active = active;
      }
      if (accessAdmin !== undefined) user.accessAdmin = accessAdmin;
    }

    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: user.email,
      subject: "Hi",
      text
    });

    await user.save();

    const { password: _, refreshToken: __, ...userWithoutPassword } = user.toObject();
    return res.json({success: true, msg: "User updated successfully", data: userWithoutPassword});

  } catch(err) {
    databaseError(err);
    if (err instanceof WorkerUnavailable) return next(err);
    if (err.name === "ValidationError") {
      return res.status(400).json({success: false, msg: Object.values(err.errors).map(e => e.message)});
    }
    if (err.name === "CastError" && err.kind === "ObjectId") {
      return res.status(400).json({success: false, msg: "Invalid ID"});
    }
    if (err instanceof multer.MulterError)
      return res.status(400).json({success: false, msg: "error in img upload"})
    return res.status(400).json({success: false, msg: err.message});
  }
};

export const DeleteUsers = async (req, res, next) => {
  try {
    const { id } = req.params;
    const requestingUser = req.user ?? {}; // Vem do middleware de autenticação

    if (!id) return res.status(400).json({success: false, msg: "Id not found"});

    const user = await User.findById(id);
    if (!user) return res.status(404).json({success: false, msg: "User not found"});

    const isOwnProfile = requestingUser.sub.toString() === id;
    const isAdmin = requestingUser.accessAdmin;

    if (!isOwnProfile && !allowedRoles.includes(isAdmin)) {
      return res.status(403).json({success: false, msg: "Unauthorized: You can only update your own profile"});
    };

    const local = await internal('equipment', '/internal/user-locations', { id }, 'USERS_LINK');
    if (local.exists)
      return res.status(403).json({success: false, msg: "Unauthorized: This user has locals. please disconect all this locals from the user"})

    const text = auth.deleted();
    if (user.cloudinary_id)
        await cloudinary.uploader.destroy(user.cloudinary_id);

    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: user.email,
      subject: "Hi",
      text
    });

    await User.findByIdAndDelete(id);
    return res.status(200).json({success: true, msg: "User deleted successfully"});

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

export const GetAllUsers = async (req, res, next) => {
  try {
    const requestingUser = req.user;

    const isAdmin = requestingUser.accessAdmin;

    if (!allowedRoles.includes(isAdmin)) {
      return res.status(403).json({success: false, msg: "Unauthorized: You can't update controllers"});
    };

    const page = req.query.page ? parseInt(req.query.page) : 1;
    const limit = 50;
    const skip = (page - 1) * limit;

    const total = await User.countDocuments();

    const UserList = await User.find({}).select('-password -refreshToken -__v').skip(skip).limit(limit);
    res.status(200).json({ success: true, data: UserList, total, page, totalPages: Math.ceil(total / limit) });;
  } catch(err) {
    databaseError(err);
    if (err instanceof WorkerUnavailable) return next(err);
    return res.status(400).json({success: false, msg: err.message});
  }
};
